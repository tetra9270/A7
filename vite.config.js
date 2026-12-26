import { defineConfig } from 'vite';
// Relative paths, so the built site works from any folder or domain.
export default defineConfig({ base: './', server: { port: 5173 }, build: { chunkSizeWarningLimit: 900 } });
