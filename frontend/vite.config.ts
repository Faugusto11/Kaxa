import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from "path"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    allowedHosts: true,
    fs: {
      // Arquivo da raiz sem extensão (ex.: /Dockerfile) é tratado como módulo JS pelo dev server,
      // falha no import-analysis e o erro vai pelo WebSocket do HMR para TODAS as abas abertas —
      // uma varredura de bot em /Dockerfile estourava o overlay de erro na tela de quem estava
      // usando o site. Negar o acesso devolve 403 sem gerar erro. Os padrões abaixo repetem o
      // default do Vite, que é substituído ao definir deny.
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "Dockerfile", ".dockerignore"],
    },
    watch: {
      usePolling: true,
    },
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
})
