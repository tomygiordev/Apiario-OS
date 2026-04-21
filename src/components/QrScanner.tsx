'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

interface QrScannerProps {
  onScan: (code: string) => void;
  onClose: () => void;
}

export function QrScanner({ onScan, onClose }: QrScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const detectorRef = useRef<unknown>(null);
  const [status, setStatus] = useState<'init' | 'scanning' | 'error' | 'no-api'>('init');
  const [errorMsg, setErrorMsg] = useState('');

  const cleanup = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const handleResult = useCallback((code: string) => {
    cleanup();
    onScan(code);
  }, [cleanup, onScan]);

  const tick = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(tick);
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const codes = await (detectorRef.current as any).detect(canvas);
      if (codes.length > 0) {
        handleResult(codes[0].rawValue as string);
        return;
      }
    } catch {
      // ignore detection errors, keep scanning
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [handleResult]);

  useEffect(() => {
    async function init() {
      if (!('BarcodeDetector' in window)) {
        setStatus('no-api');
        return;
      }
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        detectorRef.current = new (window as any).BarcodeDetector({
          formats: ['qr_code', 'code_128', 'ean_13', 'ean_8'],
        });
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setStatus('scanning');
          tick();
        }
      } catch (e: unknown) {
        const err = e as { name?: string };
        if (err.name === 'NotAllowedError') {
          setErrorMsg('Permiso de cámara denegado. Habilitalo en la configuración del navegador.');
        } else if (err.name === 'NotFoundError') {
          setErrorMsg('No se encontró ninguna cámara disponible.');
        } else {
          setErrorMsg('No se pudo iniciar la cámara.');
        }
        setStatus('error');
      }
    }
    init();
    return cleanup;
  }, [tick, cleanup]);

  // File/image input fallback (works on iOS Safari, Firefox, any browser)
  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      if ('BarcodeDetector' in window) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
          const codes = await detector.detect(canvas);
          if (codes.length > 0) {
            handleResult(codes[0].rawValue as string);
          }
        } catch {
          // ignore
        }
      }
    };
    img.src = url;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-bark-900/90 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) { cleanup(); onClose(); } }}
    >
      <div className="panel w-full max-w-sm">
        <div className="panel-header flex items-center justify-between">
          <span className="text-sm font-bold uppercase tracking-widest text-bark-700">
            Escanear QR
          </span>
          <button
            onClick={() => { cleanup(); onClose(); }}
            className="font-mono text-lg leading-none text-bark-500 hover:text-bark-800 px-1"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        {status === 'init' && (
          <div className="p-8 text-center font-mono text-sm text-bark-400 animate-pulse">
            Iniciando cámara...
          </div>
        )}

        {status === 'scanning' && (
          <div className="relative bg-black">
            <video
              ref={videoRef}
              className="w-full block"
              playsInline
              muted
            />
            <canvas ref={canvasRef} className="hidden" />
            {/* Viewfinder overlay */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-52 h-52 relative">
                {/* Corner markers */}
                <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-honey-400" />
                <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-honey-400" />
                <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-honey-400" />
                <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-honey-400" />
                {/* Scan line animation */}
                <div
                  className="absolute left-0 right-0 h-0.5 bg-honey-400/70"
                  style={{ animation: 'scanline 2s linear infinite', top: '50%' }}
                />
              </div>
            </div>
            <p className="p-3 text-center font-mono text-xs text-bark-300 bg-bark-900/60">
              Apuntá la cámara al código QR
            </p>
          </div>
        )}

        {(status === 'error' || status === 'no-api') && (
          <div className="p-5 space-y-4">
            {status === 'error' && (
              <p className="border border-clay-500 bg-clay-500/10 px-3 py-2 font-mono text-xs text-clay-600">
                {errorMsg}
              </p>
            )}
            <p className="font-mono text-xs text-bark-500">
              {status === 'no-api'
                ? 'Tu navegador no soporta detección automática. Tomá una foto del QR:'
                : 'Alternativa: tomá una foto del QR con la cámara:'}
            </p>
            <label className="btn-primary block text-center cursor-pointer">
              Abrir Cámara
              <input
                type="file"
                accept="image/*"
                // @ts-ignore – capture is valid HTML but not in React's types
                capture="environment"
                className="hidden"
                onChange={handleFile}
              />
            </label>
            <label className="btn-secondary block text-center cursor-pointer text-xs">
              Seleccionar imagen de la galería
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFile}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
