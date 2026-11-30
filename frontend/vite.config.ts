import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Paleta de cores do app: 'teal' (Verde #00bfa5) ou 'indigo' (Índigo).
 * É o ÚNICO lugar a mudar para trocar de paleta. Ela define:
 *   - <html data-palette="..."> → tokens de cor (src/index.css e src/styles/palettes.css)
 *   - os ícones/favicon → public/brand/<paleta>/
 * Para testar sem editar o arquivo: VITE_PALETTE=indigo npm run dev
 */
const PALETTE: 'teal' | 'indigo' = (process.env.VITE_PALETTE as 'teal' | 'indigo' | undefined) ?? 'teal'

// Fundo do tema claro de cada paleta (cor inicial da barra do navegador, antes do app carregar)
const LIGHT_BASE = { teal: '#eef5f3', indigo: '#f1f2f8' } as const

function paletteHtml() {
  return {
    name: 'ff-palette-html',
    transformIndexHtml: (html: string) =>
      html.replaceAll('%PALETTE%', PALETTE).replaceAll('%THEME_COLOR%', LIGHT_BASE[PALETTE]),
  }
}

export default defineConfig({
  plugins: [react(), paletteHtml()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target:      'https://localhost:7195',
        changeOrigin: true,
        secure:       false,
      },
      '/hubs': {
        target:      'https://localhost:7195',
        changeOrigin: true,
        secure:       false,
        ws:           true,
      },
    },
  },
  appType: 'spa',
})