import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { useVerifyTwoFactorLogin } from '../api/useTwoFactor'
import { getTwoFactorErrorMessage } from '../lib/twoFactorError'

interface Props {
  challengeToken: string
  onBack:         () => void
}

const inputStyle: React.CSSProperties = {
  width: '100%', background: 'var(--ff-bg-card)',
  border: '1px solid var(--ff-border-strong)', borderRadius: '12px',
  padding: '11px 16px', color: 'var(--ff-text-primary)',
  fontSize: '16px', outline: 'none', transition: 'border-color 0.15s', height: '48px',
}

// 2º passo do login: código de 6 dígitos do app ou, alternativamente, um código de recuperação
export default function TwoFactorChallengeForm({ challengeToken, onBack }: Props) {
  const { t } = useTranslation('twofactor')
  const [useRecovery, setUseRecovery] = useState(false)
  const [code, setCode]               = useState('')
  const [error, setError]             = useState<string | null>(null)
  const { mutate: verify, isPending } = useVerifyTwoFactorLogin()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!code.trim()) { setError(t('challenge.codeRequired')); return }

    setError(null)
    verify(
      { challengeToken, code: code.trim() },
      { onError: err => setError(getTwoFactorErrorMessage(err)) },
    )
  }

  function toggleMode() {
    setUseRecovery(v => !v)
    setCode('')
    setError(null)
  }

  return (
    <div className="w-full">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold" style={{ color: 'var(--ff-text-primary)', letterSpacing: '-0.025em' }}>
          {t('challenge.title')}
        </h1>
        <p className="mt-2" style={{ color: 'var(--ff-text-muted)' }}>
          {useRecovery ? t('challenge.subtitleRecovery') : t('challenge.subtitle')}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-1.5">
          <label htmlFor="twofactor-code" className="block text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
            {useRecovery ? t('challenge.codeLabelRecovery') : t('challenge.codeLabel')}
          </label>
          <input
            id="twofactor-code"
            type="text"
            autoFocus
            autoComplete="one-time-code"
            inputMode={useRecovery ? 'text' : 'numeric'}
            maxLength={useRecovery ? 16 : 6}
            value={code}
            onChange={e => setCode(useRecovery ? e.target.value.toUpperCase() : e.target.value.replace(/\D/g, ''))}
            placeholder={useRecovery ? t('challenge.recoveryPlaceholder') : t('challenge.codePlaceholder')}
            className="font-mono tracking-widest"
            style={inputStyle}
            onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
            onBlur={e => (e.target.style.borderColor = 'var(--ff-border-strong)')}
          />
          {error && <p role="alert" className="text-xs" style={{ color: 'var(--ff-expense)' }}>{error}</p>}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full h-12 rounded-xl font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
        >
          {isPending
            ? <><Loader2 size={16} className="animate-spin" />{t('common:actions.loading')}</>
            : t('challenge.submit')
          }
        </button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-3 text-sm">
        <button type="button" onClick={toggleMode} className="font-semibold" style={{ color: 'var(--ff-brand-ink)' }}>
          {useRecovery ? t('challenge.useApp') : t('challenge.useRecovery')}
        </button>
        <button type="button" onClick={onBack} style={{ color: 'var(--ff-text-secondary)' }}>
          {t('challenge.back')}
        </button>
      </div>
    </div>
  )
}
