import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En développement, les appels /chat sont relayés vers l'API FastAPI locale.
const API_TARGET = process.env.VITE_API_PROXY_TARGET || 'http://localhost:8500';

export default defineConfig({
  // GitHub Pages sert un site de projet sous /<nom-du-depot>/ : VITE_BASE=/Interface_ChatBot/ au build
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/chat': API_TARGET },
  },
  preview: {
    port: 4173,
    proxy: { '/chat': API_TARGET },
  },
});
