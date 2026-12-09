import { useState } from 'react'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSetOpeningBalance } from '@/features/accounts/api/useAccounts'
import { useLocale } from '@/hooks/useLocale'
import type { OpeningBalanceSuggestionDto } from '../types/imports.types'

interface OpeningBalanceSuggestionProps {
  /** Sugestão da API; some da resposta assim que o saldo inicial deixa de ser zero. */
  suggestion?: OpeningBalanceSuggestionDto | null
  accountId:   string
  accountName: string
}

type Mode = 'suggest' | 'applied' | 'dismissed'

// Na primeira importação de uma conta com saldo inicial zero, propõe o saldo que a conta tinha antes do
// primeiro lançamento do arquivo (saldo final do extrato menos a soma dos lançamentos), para a conta
// fechar com o extrato. A API para de devolver a sugestão depois de aplicada; por isso este componente
// guarda a que recebeu, e é recriado (key) quando a conta de destino muda.
export default function OpeningBalanceSuggestion({ suggestion, accountId, accountName }: OpeningBalanceSuggestionProps) {
  const { t }                       = useTranslation('imports')
  const { formatCurrency, formatDate } = useLocale()
  const setOpening                  = useSetOpeningBalance()

  const [shown, setShown] = useState(suggestion ?? null)
  const [mode, setMode]   = useState<Mode>('suggest')

  // A sugestão pode chegar depois da primeira renderização (arquivo ainda processando)
  if (!shown && suggestion) setShown(suggestion)
  if (!shown) return null

  async function apply() {
    if (!shown) return
    try {
      await setOpening.mutateAsync({ accountId, initialBalance: shown.amount, initialBalanceDate: shown.date })
      setMode('applied')
    } catch {
      // o hook já mostrou o aviso de erro; a tela continua como estava
    }
  }

  async function undo() {
    if (!shown) return
    try {
      await setOpening.mutateAsync({ accountId, initialBalance: 0, initialBalanceDate: shown.currentInitialBalanceDate })
      setMode('suggest')
    } catch {
      // o hook já mostrou o aviso de erro; a tela continua como estava
    }
  }

  if (mode === 'applied') {
    return (
      <div
        role="status"
        data-testid="opening-balance-applied"
        className="rounded-2xl px-5 py-3.5 flex flex-wrap items-start justify-between gap-3"
        style={{
          background: 'color-mix(in srgb, var(--ff-income) 10%, transparent)',
          border:     '1px solid color-mix(in srgb, var(--ff-income) 35%, transparent)',
        }}
      >
        <div className="flex items-start gap-2 min-w-0 flex-[1_1_240px]">
          <CheckCircle2 size={16} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--ff-income)' }} />
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
              {t('preview.openingBalance.appliedTitle', {
                amount: formatCurrency(shown.amount),
                date:   formatDate(shown.date),
              })}
            </p>
            <p className="text-[13px]" style={{ color: 'var(--ff-text-secondary)' }}>
              {t('preview.openingBalance.appliedMessage', { balance: formatCurrency(shown.statementBalance) })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={undo}
          disabled={setOpening.isPending}
          className="h-9 max-md:h-11 px-3 rounded-xl text-sm font-medium disabled:opacity-50"
          style={{ color: 'var(--ff-text-secondary)' }}
        >
          {t('preview.openingBalance.undo')}
        </button>
      </div>
    )
  }

  if (mode === 'dismissed') {
    return (
      <div
        data-testid="opening-balance-dismissed"
        className="flex flex-wrap items-center justify-between gap-3 px-1"
      >
        <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
          {t('preview.openingBalance.dismissedMessage')}
        </p>
        <button
          type="button"
          onClick={() => setMode('suggest')}
          className="h-9 max-md:h-11 px-3 rounded-xl text-xs font-medium"
          style={{ color: 'var(--ff-brand-ink)' }}
        >
          {t('preview.openingBalance.review')}
        </button>
      </div>
    )
  }

  return (
    <section
      aria-label={t('preview.openingBalance.region')}
      data-testid="opening-balance-suggestion"
      className="rounded-2xl px-5 py-4"
      style={{
        background: 'color-mix(in srgb, var(--ff-pending) 8%, transparent)',
        border:     '1px solid color-mix(in srgb, var(--ff-pending) 30%, transparent)',
      }}
    >
      <p className="flex items-start gap-2 text-sm font-semibold mb-1" style={{ color: 'var(--ff-pending)' }}>
        <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
        <span>{t('preview.openingBalance.title')}</span>
      </p>
      <p className="text-[13px] mb-3" style={{ color: 'var(--ff-text-secondary)' }}>
        {t('preview.openingBalance.message', {
          account: accountName,
          current: formatCurrency(0),
          amount:  formatCurrency(shown.amount),
          date:    formatDate(shown.date),
        })}
      </p>
      <dl
        className="text-xs grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 max-w-[460px] mb-3.5"
        style={{ color: 'var(--ff-text-secondary)' }}
      >
        <dt>{t('preview.openingBalance.statementBalance')}</dt>
        <dd className="text-right tabular-nums">{formatCurrency(shown.statementBalance)}</dd>
        <dt>{t('preview.openingBalance.transactionsTotal')}</dt>
        <dd className="text-right tabular-nums">{formatCurrency(shown.transactionsTotal)}</dd>
        <dt className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
          {t('preview.openingBalance.balanceBefore')}
        </dt>
        <dd className="text-right tabular-nums font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
          {formatCurrency(shown.amount)}
        </dd>
      </dl>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={apply}
          disabled={setOpening.isPending}
          className="h-9 max-md:h-11 max-md:basis-full px-5 rounded-xl text-sm font-medium transition-colors hover:bg-[var(--ff-brand-hover)] disabled:opacity-50"
          style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
        >
          {setOpening.isPending ? t('preview.openingBalance.accepting') : t('preview.openingBalance.accept')}
        </button>
        <button
          type="button"
          onClick={() => setMode('dismissed')}
          disabled={setOpening.isPending}
          className="h-9 max-md:h-11 max-md:basis-full px-4 rounded-xl text-sm disabled:opacity-50"
          style={{ color: 'var(--ff-text-secondary)' }}
        >
          {t('preview.openingBalance.dismiss')}
        </button>
      </div>
    </section>
  )
}
