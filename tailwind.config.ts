import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef9ff', 100: '#d8f1ff', 200: '#b9e8ff', 300: '#89dbff', 400: '#52c5ff',
          500: '#2aa6ff', 600: '#1488f5', 700: '#0d6fe1', 800: '#1259b6', 900: '#154c8f', 950: '#122f57',
        },
        surface: {
          50: '#f8fafc', 100: '#f1f5f9', 200: '#e2e8f0', 300: '#cbd5e1', 400: '#94a3b8',
          500: '#64748b', 600: '#475569', 700: '#334155', 800: '#1e293b', 900: '#0f172a', 950: '#020617',
        },
      },        
    },
  },
  plugins: [],
};

export default config;