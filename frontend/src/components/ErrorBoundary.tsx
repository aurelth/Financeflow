import { Component, type ReactNode, type ErrorInfo } from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import * as Sentry from '@sentry/react'

interface Props {
  children:  ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error:    Error | null
}

function DefaultFallback({ error, onReset }: { error: Error | null; onReset: () => void }) {
  const { t } = useTranslation('common')

  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] px-6 text-center">
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
        style={{ background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-expense) 20%, transparent)' }}
      >
        <AlertTriangle size={28} style={{ color: 'var(--ff-expense)' }} />
      </div>

      <h2 className="text-lg font-semibold mb-2" style={{ color: 'var(--ff-text-primary)' }}>
        {t('errorBoundary.title')}
      </h2>

      <p className="text-sm mb-6 max-w-sm" style={{ color: 'var(--ff-text-muted)' }}>
        {t('errorBoundary.description')}
      </p>

      {import.meta.env.DEV && error && (
        <details className="mb-6 text-left w-full max-w-sm">
          <summary
            className="text-xs cursor-pointer mb-2"
            style={{ color: 'var(--ff-text-muted)' }}
          >
            {t('errorBoundary.details')}
          </summary>
          <pre
            className="text-xs p-3 rounded-xl overflow-auto"
            style={{
              background: 'var(--ff-bg-elevated)',
              color:      'var(--ff-expense)',
              border:     '1px solid var(--ff-border)',
            }}
          >
            {error.message}
          </pre>
        </details>
      )}

      <div className="flex gap-3">
        <button
          onClick={() => onReset()}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
          style={{ background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-secondary)', border: '1px solid var(--ff-border)' }}
          onMouseEnter={e => {
            e.currentTarget.style.background = 'var(--ff-border)'
            e.currentTarget.style.color      = 'var(--ff-text-primary)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'var(--ff-bg-elevated)'
            e.currentTarget.style.color      = 'var(--ff-text-secondary)'
          }}
        >
          <RefreshCw size={15} />
          {t('errorBoundary.retry')}
        </button>

        <button
          onClick={() => { onReset(); window.location.href = '/dashboard' }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
          style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
          onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-brand-hover)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'var(--ff-brand)')}
        >
          <Home size={15} />
          {t('errorBoundary.goDashboard')}
        </button>
      </div>
    </div>
  )
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Erro de tela que o componente capturou não chega aos manipuladores globais, então é relatado aqui.
    // Sem o Sentry ligado (initSentry em lib/sentry.ts) esta chamada não faz nada.
    Sentry.captureException(error, { contexts: { react: { componentStack: info.componentStack } } })

    // Em desenvolvimento, loga o erro detalhado
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, info.componentStack)
    }
  }

  handleReset() {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback

      return <DefaultFallback error={this.state.error} onReset={() => this.handleReset()} />
    }

    return this.props.children
  }
}