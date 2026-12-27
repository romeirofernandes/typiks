import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from "@tailwindcss/vite"
import { fileURLToPath } from "node:url"
import { files } from "./files.js"
import { together } from "./together.js"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), together()],
  build: {
    rollupOptions: {
      // two files that need each other can start in the wrong order, and then nothing is drawn
      onwarn(warning, warn) {
        if (/^Circular chunk/.test(warning.message)) throw new Error(warning.message)
        warn(warning)
      },
      output: {
        manualChunks: files(fileURLToPath(new URL("./src/", import.meta.url))),
      },
    },
  },
  resolve: {
    alias: {
      "@shared": fileURLToPath(new URL("../shared", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
})
