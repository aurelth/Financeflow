import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { sentryVitePlugin } from '@sentry/vite-plugin'

/**
 * Paleta de cores do app: 'teal' (Verde #00bfa5) ou 'indigo' (Índigo).
 * É o ÚNICO lugar a mudar para trocar de paleta. Ela define:
 *   - <html data-palette="..."> → tokens de cor (src/index.css e src/styles/palettes.css)
 *   - os ícones/favicon e os ícones do app instalado (PWA) → public/brand/<paleta>/
 * Para testar sem editar o arquivo: VITE_PALETTE=indigo npm run dev
 */
const PALETTE: 'teal' | 'indigo' = (process.env.VITE_PALETTE as 'teal' | 'indigo' | undefined) ?? 'teal'

// Fundo do tema claro de cada paleta (cor inicial da barra do navegador, antes do app carregar)
const LIGHT_BASE = { teal: '#eef5f3', indigo: '#f1f2f8' } as const

const OTHER_PALETTE = PALETTE === 'teal' ? 'indigo' : 'teal'

// PWA: manifest + service worker. O app é instalável na tela inicial e abre o "casco" (telas) sem internet.
// Dados financeiros NUNCA entram no cache: /api, /hubs e /uploads sempre vão direto à rede.
function pwa() {
  return VitePWA({
    // 'prompt': a versão nova só entra quando a pessoa toca em "Atualizar" (src/components/pwa/PwaPrompt.tsx)
    registerType: 'prompt',
    injectRegister: false,
    manifest: {
      id: '/',
      name: 'FinanceFlow',
      short_name: 'FinanceFlow',
      description: 'Gestão financeira pessoal: contas, transações, orçamentos, metas e relatórios.',
      lang: 'pt-BR',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      categories: ['finance', 'productivity'],
      background_color: LIGHT_BASE[PALETTE],
      theme_color: LIGHT_BASE[PALETTE],
      icons: [
        { src: `/brand/${PALETTE}/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: `/brand/${PALETTE}/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: `/brand/${PALETTE}/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      shortcuts: [
        { name: 'Dashboard', url: '/dashboard', icons: [{ src: `/brand/${PALETTE}/icon-192.png`, sizes: '192x192', type: 'image/png' }] },
        { name: 'Transações', url: '/transactions', icons: [{ src: `/brand/${PALETTE}/icon-192.png`, sizes: '192x192', type: 'image/png' }] },
      ],
    },
    workbox: {
      // O service worker não precisa de source map (o build.sourcemap do Sentry geraria um só para ele)
      sourcemap: false,
      globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      // Só os ícones da paleta ativa vão para o cache
      // O gerador de PDF é um pedaço grande e raro: baixa só quando alguém exporta, e fica guardado depois
      globIgnores: [`brand/${OTHER_PALETTE}/**`, '**/html2pdf-*.js'],
      runtimeCaching: [
        {
          urlPattern: /\/assets\/html2pdf-.*\.js$/,
          handler: 'CacheFirst',
          options: { cacheName: 'ff-lazy-chunks', expiration: { maxEntries: 4 } },
        },
      ],
      navigateFallback: '/index.html',
      navigateFallbackDenylist: [/^\/api\//, /^\/hubs\//, /^\/uploads\//],
      cleanupOutdatedCaches: true,
      maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
    },
  })
}

/**
 * Sentry: envio dos source maps, para os erros de produção mostrarem arquivo e linha legíveis.
 * Só liga quando existe SENTRY_AUTH_TOKEN (no deploy). No CI, no dev e no seu computador nada é enviado
 * e nenhum .map é gerado. Os .map são apagados da pasta dist depois do envio: não vão para o servidor.
 * O nome da versão (VITE_SENTRY_RELEASE) é o mesmo que o site informa em src/lib/sentry.ts.
 */
const SENTRY_UPLOAD = Boolean(process.env.SENTRY_AUTH_TOKEN)

function sentry() {
  return sentryVitePlugin({
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    authToken: process.env.SENTRY_AUTH_TOKEN,
    release: { name: process.env.VITE_SENTRY_RELEASE },
    sourcemaps: { filesToDeleteAfterUpload: ['./dist/**/*.map'] },
    telemetry: false,
    // Se o Sentry estiver fora do ar, o deploy não pode falhar por causa disso
    errorHandler: err => console.warn('[sentry] envio dos source maps falhou:', err.message),
  })
}

function paletteHtml() {
  return {
    name: 'ff-palette-html',
    transformIndexHtml: (html: string) =>
      html.replaceAll('%PALETTE%', PALETTE).replaceAll('%THEME_COLOR%', LIGHT_BASE[PALETTE]),
  }
}

export default defineConfig({
  // O plugin do Sentry vai por último, depois de todos os outros
  plugins: [react(), paletteHtml(), pwa(), ...(SENTRY_UPLOAD ? [sentry()] : [])],
  // 'hidden' gera os .map sem apontar para eles dentro do JS (só o Sentry usa)
  build: { sourcemap: SENTRY_UPLOAD ? 'hidden' : false },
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