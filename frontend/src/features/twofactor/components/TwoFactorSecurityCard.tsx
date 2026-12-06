import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, ShieldCheck } from 'lucide-react'
import {
  useDisableTwoFactor,
  useRegenerateRecoveryCodes,
  useTwoFactorStatus,
} from '../api/useTwoFactor'
import { getTwoFactorErrorMessage } from '../lib/twoFactorError'
import RecoveryCodesPanel from './RecoveryCodesPanel'
import TwoFactorConfirmForm from './TwoFactorConfirmForm'
import TwoFactorSetupFlow from './TwoFactorSetupFlow'
import { primaryButtonStyle, secondaryButtonStyle } from './styles'

type Mode = 'idle' | 'setup' | 'disable' | 'regenerate' | 'newCodes'

// Cartão "Autenticação em dois fatores" do Perfil: ativar, ver a situação, gerar novos códigos e desativar
export default function TwoFactorSecurityCard() {
  const { t } = useTranslation('twofactor')
  const { data: status, isLoading, isError } = useTwoFactorStatus()
  const [mode, setMode]         = useState<Mode>('idle')
  const [newCodes, setNewCodes] = useState<string[]>([])

  const disable    = useDisableTwoFactor()
  const regenerate = useRegenerateRecoveryCodes()

  const lowCodes = !!status?.enabled && status.recoveryCodesRemaining <= 2

  return (
    <div
      className="rounded-2xl p-6"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} style={{ color: 'var(--ff-brand-ink)' }} />
          <h2 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>{t('card.title')}</h2>
        </div>
        {status?.available && (
          <span
            className="px-2 py-0.5 rounded-full text-xs font-medium"
            style={status.enabled
              ? { background: 'var(--ff-brand-soft)', color: 'var(--ff-brand-ink)' }
              : { background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-muted)', border: '1px solid var(--ff-border)' }}
          >
            {status.enabled ? t('card.statusActive') : t('card.statusInactive')}
          </span>
        )}
      </div>

      {isLoading && <Loader2 size={18} className="animate-spin" style={{ color: 'var(--ff-brand-ink)' }} />}

      {isError && <p className="text-sm" style={{ color: 'var(--ff-expense)' }}>{t('card.loadError')}</p>}

      {status && !status.available && (
        <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>{t('card.unavailable')}</p>
      )}

      {status?.available && (
        <div className="space-y-4">
          {mode === 'idle' && (
            <>
              <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>{t('card.description')}</p>

              {status.enabled && (
                <div className="space-y-1">
                  <p className="text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
                    {t('card.codesRemaining', { count: status.recoveryCodesRemaining })}
                  </p>
                  {lowCodes && (
                    <p role="status" className="text-sm" style={{ color: 'var(--ff-expense)' }}>{t('card.codesLow')}</p>
                  )}
                  {status.required && (
                    <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>{t('card.requiredNote')}</p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {!status.enabled && (
                  <button
                    type="button"
                    onClick={() => setMode('setup')}
                    className="px-6 h-10 rounded-xl text-sm font-medium"
                    style={primaryButtonStyle}
                  >
                    {t('card.enable')}
                  </button>
                )}
                {status.enabled && (
                  <button
                    type="button"
                    onClick={() => setMode('regenerate')}
                    className="px-4 h-10 rounded-xl text-sm font-medium"
                    style={secondaryButtonStyle}
                  >
                    {t('card.regenerate')}
                  </button>
                )}
                {status.enabled && !status.required && (
                  <button
                    type="button"
                    onClick={() => setMode('disable')}
                    className="px-4 h-10 rounded-xl text-sm font-medium"
                    style={{ ...secondaryButtonStyle, color: 'var(--ff-expense)' }}
                  >
                    {t('card.disable')}
                  </button>
                )}
              </div>
            </>
          )}

          {mode === 'setup' && (
            <TwoFactorSetupFlow onDone={() => setMode('idle')} onCancel={() => setMode('idle')} />
          )}

          {mode === 'disable' && (
            <TwoFactorConfirmForm
              title={t('confirm.disableTitle')}
              description={t('confirm.disableDescription')}
              submitLabel={t('confirm.disableSubmit')}
              danger
              isPending={disable.isPending}
              onCancel={() => setMode('idle')}
              onSubmit={(values, onError) =>
                disable.mutate(values, {
                  onSuccess: () => setMode('idle'),
                  onError:   err => onError(getTwoFactorErrorMessage(err)),
                })
              }
            />
          )}

          {mode === 'regenerate' && (
            <TwoFactorConfirmForm
              title={t('confirm.regenerateTitle')}
              description={t('confirm.regenerateDescription')}
              submitLabel={t('confirm.regenerateSubmit')}
              isPending={regenerate.isPending}
              onCancel={() => setMode('idle')}
              onSubmit={(values, onError) =>
                regenerate.mutate(values, {
                  onSuccess: data => { setNewCodes(data.recoveryCodes); setMode('newCodes') },
                  onError:   err  => onError(getTwoFactorErrorMessage(err)),
                })
              }
            />
          )}

          {mode === 'newCodes' && (
            <RecoveryCodesPanel codes={newCodes} onDone={() => { setNewCodes([]); setMode('idle') }} />
          )}
        </div>
      )}
    </div>
  )
}
