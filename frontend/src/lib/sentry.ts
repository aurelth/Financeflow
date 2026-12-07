import * as Sentry from '@sentry/react'
import { isAxiosError } from 'axios'
import { useAuthStore } from '@/store/authStore'

/**
 * Relato de erros do site (Sentry).
 * Sem VITE_SENTRY_DSN (desenvolvimento, CI e testes) fica desligado e nada é enviado.
 *
 * Privacidade: sem gravação de sessão, sem captura de tela e sem rastreamento de desempenho.
 * A pessoa aparece só pelo id; query strings (filtros, buscas, valores) são cortadas das URLs.
 */
const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined

// Corta a query string e o fragmento de uma URL ou caminho
function withoutQuery(url: string): string {
  const cut = url.search(/[?#]/)
  return cut === -1 ? url : url.slice(0, cut)
}

export function initSentry(): void {
  if (!dsn) return

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    // O commit do deploy; o mesmo nome é usado no envio dos source maps (vite.config.ts)
    release: (import.meta.env.VITE_SENTRY_RELEASE as string | undefined) || undefined,

    // Por padrão o SDK coleta cookies, cabeçalhos, corpo das requisições e filtros da URL: aqui tudo isso fica desligado
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    },

    // Pistas do que a pessoa fez antes do erro: sem console e sem cliques (o texto da tela pode ser dado financeiro).
    // Ficam as chamadas à API e a navegação entre telas (já sem query string, ver beforeBreadcrumb)
    integrations: defaults => [
      ...defaults.filter(integration => integration.name !== 'Console' && integration.name !== 'Breadcrumbs'),
      Sentry.breadcrumbsIntegration({ dom: false }),
    ],

    // Ruído conhecido que não é falha do app
    ignoreErrors: [
      'ResizeObserver loop limit exceeded',
      'ResizeObserver loop completed with undelivered notifications.',
    ],
    denyUrls: [/^chrome-extension:\/\//i, /^moz-extension:\/\//i, /^safari-(web-)?extension:\/\//i],

    beforeBreadcrumb(breadcrumb) {
      const data = breadcrumb.data
      if (data) {
        for (const key of ['url', 'from', 'to']) {
          if (typeof data[key] === 'string') data[key] = withoutQuery(data[key])
        }
      }
      return breadcrumb
    },

    beforeSend(event, hint) {
      // Falha de chamada à API (4xx/5xx) já é registrada pelo backend; aqui só entra erro do próprio site
      if (isAxiosError(hint.originalException)) return null

      if (event.request) {
        if (event.request.url) event.request.url = withoutQuery(event.request.url)
        delete event.request.query_string
      }
      return event
    },
  })

  // A pessoa logada aparece só pelo id (nunca e-mail nem nome)
  const identify = (id?: string) => Sentry.setUser(id ? { id } : null)
  identify(useAuthStore.getState().user?.id)
  useAuthStore.subscribe(state => identify(state.user?.id))
}
