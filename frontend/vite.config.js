import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Această secțiune este critică pentru Windows/WSL
    watch: {
      usePolling: true,
    },
    host: true, // Expune serverul în rețea (util pentru teste)
    strictPort: true,
    port: 5173, 
  }
})