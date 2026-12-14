import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Single-file build: dist/index.html carries all JS/CSS inline so the prototype
// opens straight from the filesystem and the screenshot runner needs no server.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  build: { target: 'es2019', cssCodeSplit: false, assetsInlineLimit: 100000000, chunkSizeWarningLimit: 4000 },
});
