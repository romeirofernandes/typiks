import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from "@tailwindcss/vite"
import { fileURLToPath } from "node:url"
import { together } from "./together.js"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), together()],
  build: {
    rollupOptions: {
      output: {
        // these change far less often than the game, so a returning player keeps them cached across deploys
        manualChunks: {
          react: ["react", "react-dom", "react-dom/client", "react-router-dom"],
          firebase: ["firebase/app", "firebase/auth"],
        },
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
