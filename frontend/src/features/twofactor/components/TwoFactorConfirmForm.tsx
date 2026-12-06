import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { dangerButtonStyle, inputStyle, labelStyle, primaryButtonStyle, secondaryButtonStyle } from './styles'

interface Props {
  title:        string
  description:  string
  submitLabel:  string
  danger?:      boolean
  isPending:    boolean
  // Deve chamar a mutation; o erro volta pelos callbacks para ser mostrado aqui
  onSubmit:     (values: { password: string; code: string }, onError: (message: string) => void) => void
  onCancel:     () => void
}

// Confirmação de operação sensível: senha atual + código do app (ou de recuperação)
export default function TwoFactorConfirmForm({
  title, description, submitLabel, danger = false, isPending, onSubmit, onCancel,
}: Props) {
  const { t } = useTranslation('twofactor')
  const [password, setPassword] = useState('')
  const [code, setCode]         = useState('')
  const [error, setError]       = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!password) { setError(t('confirm.passwordRequired')); return }
    if (!code.trim()) { setError(t('challenge.codeRequired')); return }

    setError(null)
    onSubmit({ password, code: code.trim() }, message => setError(message))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h3 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>{title}</h3>
        <p className="text-sm mt-1" style={{ color: 'var(--ff-text-muted)' }}>{description}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="min-w-0">
          <label htmlFor="tf-password" style={labelStyle}>{t('confirm.passwordLabel')}</label>
          <input
            id="tf-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            style={inputStyle}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor="tf-code" style={labelStyle}>{t('confirm.codeLabel')}</label>
          <input
            id="tf-code"
            type="text"
            autoComplete="one-time-code"
            maxLength={16}
            value={code}
            onChange={e => setCode(e.target.value)}
            className="font-mono"
            style={inputStyle}
          />
        </div>
      </div>

      {error && <p role="alert" className="text-sm" style={{ color: 'var(--ff-expense)' }}>{error}</p>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="px-6 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 inline-flex items-center gap-2"
          style={danger ? dangerButtonStyle : primaryButtonStyle}
        >
          {isPending && <Loader2 size={14} className="animate-spin" />}
          {submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isPending}
          className="px-4 h-10 rounded-xl text-sm font-medium disabled:opacity-50"
          style={secondaryButtonStyle}
        >
          {t('setup.cancel')}
        </button>
      </div>
    </form>
  )
}
