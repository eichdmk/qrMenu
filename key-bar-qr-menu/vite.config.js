import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig({
  plugins: [react()],
  
  build: {
    // esbuild — дефолт Vite: быстрее terser и не требует отдельной зависимости
    minify: 'esbuild',
    esbuild: {
      drop: ['console', 'debugger'],
    },

    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'ui-vendor': ['react-toastify'],
        },
      },
    },

    chunkSizeWarningLimit: 1000,
    sourcemap: false,
  },
  
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      'react-toastify',
      'axios',
    ],
  },
  
  server: {
    hmr: true,
  },
})