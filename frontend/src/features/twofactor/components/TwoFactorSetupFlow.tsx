import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Copy, Loader2 } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useEnableTwoFactor, useSetupTwoFactor } from '../api/useTwoFactor'
import { getTwoFactorErrorMessage } from '../lib/twoFactorError'
import { copyText } from '../lib/clipboard'
import RecoveryCodesPanel from './RecoveryCodesPanel'
import { inputStyle, primaryButtonStyle, secondaryButtonStyle } from './styles'
import type { TwoFactorSetup } from '../types/twoFactor.types'

interface Props {
  // Chamado quando o usuário conclui (depois de guardar os códigos) ou cancela antes de ativar
  onDone:    () => void
  onCancel?: () => void
}

type Step = 'intro' | 'scan' | 'codes'

// Fluxo de ativação: gerar segredo → escanear o QR → confirmar o 1º código → guardar os códigos de recuperação
export default function TwoFactorSetupFlow({ onDone, onCancel }: Props) {
  const { t } = useTranslation('twofactor')
  const [step, setStep]         = useState<Step>('intro')
  const [setup, setSetup]       = useState<TwoFactorSetup | null>(null)
  const [code, setCode]         = useState('')
  const [codes, setCodes]       = useState<string[]>([])
  const [error, setError]       = useState<string | null>(null)

  const setupMutation  = useSetupTwoFactor()
  const enableMutation = useEnableTwoFactor()

  function handleStart() {
    setError(null)
    setupMutation.mutate(undefined, {
      onSuccess: data => { setSetup(data); setStep('scan') },
      onError:   err  => setError(getTwoFactorErrorMessage(err)),
    })
  }

  function handleActivate(e: React.FormEvent) {
    e.preventDefault()
    if (!code.trim()) { setError(t('challenge.codeRequired')); return }

    setError(null)
    enableMutation.mutate(code, {
      onSuccess: data => { setCodes(data.recoveryCodes); setStep('codes') },
      onError:   err  => setError(getTwoFactorErrorMessage(err)),
    })
  }

  async function handleCopySecret() {
    if (!setup) return
    if (await copyText(setup.secret)) toast.success(t('setup.secretCopied'))
  }

  if (step === 'codes') return <RecoveryCodesPanel codes={codes} onDone={onDone} />

  if (step === 'intro') {
    return (
      <div className="space-y-4">
        <p className="text-sm" style={{ color: 'var(--ff-text-secondary)' }}>{t('setup.intro')}</p>
        {error && <p role="alert" className="text-sm" style={{ color: 'var(--ff-expense)' }}>{error}</p>}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleStart}
            disabled={setupMutation.isPending}
            className="px-6 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 inline-flex items-center gap-2"
            style={primaryButtonStyle}
          >
            {setupMutation.isPending && <Loader2 size={14} className="animate-spin" />}
            {t('setup.start')}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className="px-4 h-10 rounded-xl text-sm font-medium" style={secondaryButtonStyle}>
              {t('setup.cancel')}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleActivate} className="space-y-5">
      <div className="space-y-3">
        <h3 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>{t('setup.scanTitle')}</h3>
        <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>{t('setup.scanHelp')}</p>

        {setup && (
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            {/* Fundo branco fixo: o QR precisa de contraste alto em qualquer tema */}
            <div className="rounded-xl p-3 bg-white shrink-0" role="img" aria-label={t('setup.qrAlt')}>
              <QRCodeSVG value={setup.otpAuthUri} size={168} />
            </div>

            <div className="space-y-2 min-w-0">
              <p className="text-xs uppercase tracking-wide" style={{ color: 'var(--ff-text-muted)' }}>
                {t('setup.manualTitle')}
              </p>
              <p className="font-mono text-sm break-all select-all" style={{ color: 'var(--ff-text-primary)' }}>
                {setup.secret.match(/.{1,4}/g)?.join(' ')}
              </p>
              <button
                type="button"
                onClick={handleCopySecret}
                className="inline-flex items-center gap-2 px-3 h-8 rounded-lg text-xs font-medium"
                style={secondaryButtonStyle}
              >
                <Copy size={12} />{t('setup.copySecret')}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>{t('setup.codeTitle')}</h3>
        <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>{t('setup.codeHelp')}</p>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
          placeholder={t('challenge.codePlaceholder')}
          aria-label={t('challenge.codeLabel')}
          className="font-mono tracking-[0.3em] text-center sm:max-w-48"
          style={inputStyle}
        />
        {error && <p role="alert" className="text-sm" style={{ color: 'var(--ff-expense)' }}>{error}</p>}
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={enableMutation.isPending}
          className="px-6 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 inline-flex items-center gap-2"
          style={primaryButtonStyle}
        >
          {enableMutation.isPending && <Loader2 size={14} className="animate-spin" />}
          {t('setup.activate')}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="px-4 h-10 rounded-xl text-sm font-medium" style={secondaryButtonStyle}>
            {t('setup.cancel')}
          </button>
        )}
      </div>
    </form>
  )
}
