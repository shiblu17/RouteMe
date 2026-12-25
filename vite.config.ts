import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      react: 'preact/compat',
      'react-dom/test-utils': 'preact/test-utils',
      'react-dom': 'preact/compat',
      'react/jsx-runtime': 'preact/jsx-runtime',
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/preact')) return 'vendor-preact'
          if (id.includes('node_modules/lucide-react')) return 'vendor-icons'
          if (id.includes('AlarmTab')) return 'feature-alarm'
          if (id.includes('StudyTab') || id.includes('ProgressTab')) return 'feature-study'
        },
      },
    },
  },
})
