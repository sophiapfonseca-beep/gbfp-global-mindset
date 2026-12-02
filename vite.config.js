import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_BASE: sub-path where the site is served (GitHub Pages: '/gbfp-global-mindset/').
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  build: { sourcemap: false },
});
