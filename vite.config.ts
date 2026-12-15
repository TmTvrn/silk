import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "./",
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  optimizeDeps: {
    // Keep Havok out of the dep pre-bundler so its `new URL("HavokPhysics.wasm", import.meta.url)`
    // keeps resolving next to the module in dev.
    exclude: ["@babylonjs/havok"],
  },
  server: {
    port: 5114,
    strictPort: true,
    // QA_NO_HMR=1 keeps headless capture runs stable while files change underneath them.
    hmr: process.env.QA_NO_HMR ? false : undefined,
  },
  build: {
    chunkSizeWarningLimit: 12000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@babylonjs/core')) {
            return 'babylon-core';
          }
          if (id.includes('@babylonjs/havok')) {
            return 'babylon-havok';
          }
          if (id.includes('node_modules')) {
            return 'vendor';
          }
        }
      }
    }
  }
})
