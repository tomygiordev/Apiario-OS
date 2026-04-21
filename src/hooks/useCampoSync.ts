import { useState, useEffect, useCallback } from 'react';
import { upsertTambores } from '@/app/actions/tambores';
import type { DteOfflinePayload } from '@/types';

const DB_NAME = 'apiario_os_campo';
const DB_VERSION = 1;
const STORE_NAME = 'dtes_offline';

function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'dte_id' });
        store.createIndex('synced', 'synced', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveToIndexedDB(payload: DteOfflinePayload): Promise<void> {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req = tx.objectStore(STORE_NAME).put(payload);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function getUnsyncedFromIndexedDB(): Promise<DteOfflinePayload[]> {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result.filter((payload) => !payload.synced));
    req.onerror = () => reject(req.error);
  });
}

async function markAsSynced(dte_id: string): Promise<void> {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(dte_id);
    getReq.onsuccess = () => {
      const record = getReq.result as DteOfflinePayload;
      record.synced = true;
      const putReq = store.put(record);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
}

async function syncPayload(payload: DteOfflinePayload): Promise<void> {
  const response = await fetch('/api/sync/dte', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Sync failed: ${response.statusText}`);
  }

  const tamboresInput = payload.qr_codes.map((qr) => ({
    qr_code: qr,
    productor_id: payload.productor_id,
    dte_id: payload.dte_id,
    turno_id: payload.turno_id,
    estado: 'lleno' as const,
  }));

  if (tamboresInput.length > 0) {
    await upsertTambores(tamboresInput);
  }
}

interface UseCampoSyncReturn {
  activeDte: DteOfflinePayload | null;
  scannedCodes: string[];
  isSyncing: boolean;
  isOnline: boolean;
  initDte: (params: {
    dte_id: string;
    numero_dte: string;
    productor_id: string;
    turno_id?: string;
    apiario_origen_id?: string;
    fecha_emision?: string;
  }) => void;
  addQrCode: (qr_code: string) => Promise<void>;
  removeQrCode: (qr_code: string) => void;
  saveDteOffline: () => Promise<void>;
  forceSync: () => Promise<void>;
}

export function useCampoSync(): UseCampoSyncReturn {
  const [activeDte, setActiveDte] = useState<DteOfflinePayload | null>(null);
  const [scannedCodes, setScannedCodes] = useState<string[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const syncPendingPayloads = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    setIsSyncing(true);
    try {
      const pending = await getUnsyncedFromIndexedDB();
      for (const payload of pending) {
        await syncPayload(payload);
        await markAsSynced(payload.dte_id);
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncPendingPayloads();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncPendingPayloads]);

  const initDte = useCallback(
    (params: {
      dte_id: string;
      numero_dte: string;
      productor_id: string;
      turno_id?: string;
      apiario_origen_id?: string;
      fecha_emision?: string;
    }) => {
      const payload: DteOfflinePayload = {
        ...params,
        fecha_emision: params.fecha_emision ?? new Date().toISOString(),
        qr_codes: [],
        synced: false,
        created_at: new Date().toISOString(),
      };
      setActiveDte(payload);
      setScannedCodes([]);
    },
    []
  );

  const addQrCode = useCallback(
    async (qr_code: string) => {
      if (!activeDte || scannedCodes.includes(qr_code)) return;
      const updatedCodes = [...scannedCodes, qr_code];
      setScannedCodes(updatedCodes);
      const updatedPayload = { ...activeDte, qr_codes: updatedCodes };
      setActiveDte(updatedPayload);
      await saveToIndexedDB(updatedPayload);
    },
    [activeDte, scannedCodes]
  );

  const removeQrCode = useCallback(
    (qr_code: string) => {
      if (!activeDte) return;
      const updatedCodes = scannedCodes.filter((c) => c !== qr_code);
      setScannedCodes(updatedCodes);
      const updatedPayload = { ...activeDte, qr_codes: updatedCodes };
      setActiveDte(updatedPayload);
      saveToIndexedDB(updatedPayload);
    },
    [activeDte, scannedCodes]
  );

  const saveDteOffline = useCallback(async () => {
    if (activeDte) await saveToIndexedDB(activeDte);
  }, [activeDte]);

  return {
    activeDte,
    scannedCodes,
    isSyncing,
    isOnline,
    initDte,
    addQrCode,
    removeQrCode,
    saveDteOffline,
    forceSync: syncPendingPayloads,
  };
}
