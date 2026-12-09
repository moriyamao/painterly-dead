import { defineConfig } from 'vite';

// Relative asset paths, so the build runs from any folder: GitHub Pages project sites, artifacts, a zip.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } });
