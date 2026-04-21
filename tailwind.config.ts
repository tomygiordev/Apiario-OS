import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        cream: '#F5F0E8',
        parchment: '#EDE6D8',
        bark: {
          50: '#F5F0E8',
          100: '#EDE6D8',
          200: '#D9CDBA',
          300: '#C4B49C',
          400: '#A8947A',
          500: '#8B7355',
          600: '#6B5740',
          700: '#4A3C2C',
          800: '#2E2518',
          900: '#1A150E',
        },
        honey: {
          400: '#E8A832',
          500: '#D4942A',
          600: '#B87D22',
        },
        field: {
          500: '#5A7A3A',
          600: '#4A6630',
        },
        clay: {
          500: '#C45C3E',
          600: '#A84D33',
        },
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'system-ui', 'sans-serif'],
        body: ['Barlow', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
