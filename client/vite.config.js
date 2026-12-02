import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': process.env.API_URL || 'https://orbit-motors.onrender.com',
      '/uploads': process.env.API_URL || 'https://orbit-motors.onrender.com/uploads',
    },
  },
})
