import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { formatCurrency, formatDate } from '@/lib/format'
import AdjustOpeningBalanceDialog from './AdjustOpeningBalanceDialog'
import type { Account, AccountReconciliation } from '../types/account.types'

interface ReconciliationStatusLineProps {
  reconciliation?: AccountReconciliation
  currency:        string
  /** Quando informada, a diferença ganha o botão "Ajustar saldo inicial". */
  account?:        Account
}

// Situação da conta frente ao último extrato OFX confirmado: conciliada, com diferença,
// sem extrato com saldo ou impossível de comparar.
export default function ReconciliationStatusLine({ reconciliation, currency, account }: ReconciliationStatusLineProps) {
  const { t, i18n } = useTranslation('accounts')
  const [adjusting, setAdjusting] = useState(false)

  if (!reconciliation) return null

  const date = reconciliation.statementDate ? formatDate(reconciliation.statementDate, i18n.language) : ''

  if (reconciliation.status === 'Matched') {
    return (
      <p
        data-testid="reconciliation-matched"
        className="flex items-center gap-1.5 text-xs"
        style={{ color: 'var(--ff-income)' }}
      >
        <CheckCircle2 size={12} />
        {t('reconciliation.matched', { date })}
      </p>
    )
  }

  if (reconciliation.status === 'Divergent') {
    const difference = reconciliation.difference ?? 0
    const hint = difference > 0 ? t('reconciliation.missingIncome') : t('reconciliation.extraIncome')

    return (
      <div
        data-testid="reconciliation-divergent"
        role="status"
        className="rounded-xl px-3 py-2.5 space-y-1.5"
        style={{ background: 'color-mix(in srgb, var(--ff-pending) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-pending) 30%, transparent)' }}
      >
        <p className="flex items-start gap-1.5 text-xs font-medium" style={{ color: 'var(--ff-pending)' }}>
          <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
          {t('reconciliation.divergent', {
            amount: formatCurrency(Math.abs(difference), i18n.language, currency),
            date,
          })}
        </p>
        <dl className="text-xs grid grid-cols-2 gap-x-3" style={{ color: 'var(--ff-text-secondary)' }}>
          <dt>{t('reconciliation.bankBalance')}</dt>
          <dd className="text-right">
            {formatCurrency(reconciliation.statementBalance ?? 0, i18n.language, currency)}
          </dd>
          <dt>{t('reconciliation.calculatedBalance')}</dt>
          <dd className="text-right">
            {formatCurrency(reconciliation.calculatedBalance ?? 0, i18n.language, currency)}
          </dd>
        </dl>
        <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>{hint}</p>

        {account && difference !== 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1">
            <button
              type="button"
              onClick={() => setAdjusting(true)}
              className="h-9 max-md:h-11 max-md:basis-full px-5 rounded-xl text-sm font-medium transition-colors hover:bg-[var(--ff-brand-hover)]"
              style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
            >
              {t('reconciliation.adjustButton')}
            </button>
            <p className="text-xs flex-1 basis-[180px]" style={{ color: 'var(--ff-text-muted)' }}>
              {t(difference > 0 ? 'reconciliation.adjustHintAdd' : 'reconciliation.adjustHintSubtract', {
                amount:  formatCurrency(Math.abs(difference), i18n.language, currency),
                current: formatCurrency(account.initialBalance, i18n.language, currency),
              })}
            </p>
          </div>
        )}

        {adjusting && account && (
          <AdjustOpeningBalanceDialog
            account={account}
            reconciliation={reconciliation}
            onClose={() => setAdjusting(false)}
          />
        )}
      </div>
    )
  }

  const message = reconciliation.status === 'Unavailable'
    ? t('reconciliation.unavailable')
    : t('reconciliation.noStatement')

  return (
    <p
      data-testid="reconciliation-none"
      className="flex items-start gap-1.5 text-xs"
      style={{ color: 'var(--ff-text-muted)' }}
    >
      <Info size={12} className="flex-shrink-0 mt-0.5" />
      {message}
    </p>
  )
}
