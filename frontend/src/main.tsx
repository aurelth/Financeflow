import '@/lib/i18n'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import { Toaster } from '@/components/ui/sonner'
import PwaPrompt from '@/components/pwa/PwaPrompt'
import { initSentry } from '@/lib/sentry'
import AppRouter from './routes/AppRouter'
import './index.css'
import './styles/palettes.css'

// Relato de erros: só liga quando o build tem VITE_SENTRY_DSN
initSentry()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5, // 5 minutos
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AppRouter />
        <Toaster position="top-right" />
        <PwaPrompt />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>
)