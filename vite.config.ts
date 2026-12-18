import { defineConfig } from 'vite'

// Relative asset paths allow the same build to live on a subdirectory or domain root.
export default defineConfig({ base: './', envDir: false, build: { chunkSizeWarningLimit: 700 } })
