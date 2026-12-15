import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // caminhos relativos: funciona em qualquer pasta/hospedagem
  plugins: [react(), tailwindcss()],
})
