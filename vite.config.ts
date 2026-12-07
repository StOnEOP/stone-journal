import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Only PQ_PUBLIC_* variables may reach the browser bundle, so a leftover
  // VITE_* secret in an env file can never be shipped by accident.
  envPrefix: 'PQ_PUBLIC_',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
});
