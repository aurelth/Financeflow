import { useEffect } from 'react'
import { Info, Scale } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { formatCurrency, formatDate } from '@/lib/format'
import { useSetOpeningBalance } from '../api/useAccounts'
import { computeOpeningAdjustment } from '../lib/openingBalance'
import type { Account, AccountReconciliation } from '../types/account.types'

interface AdjustOpeningBalanceDialogProps {
  account:        Account
  reconciliation: AccountReconciliation
  onClose:        () => void
}

// Quanto tempo o aviso com "Desfazer" fica na tela
const UNDO_TOAST_MS = 9000

// Confirmação do ajuste do saldo inicial: soma a diferença do extrato ao saldo inicial para a conta
// fechar com o extrato, mantendo a data. Mostra o antes e o depois, e o aviso dá a chance de desfazer.
export default function AdjustOpeningBalanceDialog({ account, reconciliation, onClose }: AdjustOpeningBalanceDialogProps) {
  const { t, i18n } = useTranslation('accounts')
  const setOpening  = useSetOpeningBalance()

  const adjustment = computeOpeningAdjustment(account, reconciliation)
  const money      = (value: number) => formatCurrency(value, i18n.language, account.currency)
  const statementDate = reconciliation.statementDate ? formatDate(reconciliation.statementDate, i18n.language) : ''

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !setOpening.isPending) onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, setOpening.isPending])

  async function handleConfirm() {
    const previous = { initialBalance: account.initialBalance, initialBalanceDate: account.initialBalanceDate }

    try {
      await setOpening.mutateAsync({
        accountId:          account.id,
        initialBalance:     adjustment.newInitialBalance,
        initialBalanceDate: account.initialBalanceDate,
      })
    } catch {
      return // o aviso de erro já foi mostrado pelo hook
    }

    onClose()

    // O diálogo já fechou: o desfazer não depende dele, só da API
    // Espaço sem quebra: o aviso é estreito no celular e "R$" não deve ficar sozinho numa linha
    const newAmount = money(adjustment.newInitialBalance).replace(/ /g, '\u00A0')
    toast.success(t('toast.openingAdjusted', { amount: newAmount }), {
      duration: UNDO_TOAST_MS,
      action: {
        label: t('toast.undo'),
        onClick: () => {
          setOpening
            .mutateAsync({ accountId: account.id, ...previous })
            .then(() => toast.success(t('toast.openingRestored')))
            .catch(() => { /* o aviso de erro já foi mostrado pelo hook */ })
        },
      },
    })
  }

  const rowStyle = { borderBottom: '1px solid var(--ff-border)' }

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="adjust-opening-title"
        aria-describedby="adjust-opening-message"
        className="rounded-2xl p-6 w-full max-w-md shadow-[var(--ff-shadow-pop)]"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
          style={{ background: 'var(--ff-brand-soft)' }}
        >
          <Scale size={22} style={{ color: 'var(--ff-brand-ink)' }} />
        </div>
        <h2 id="adjust-opening-title" className="font-semibold text-lg mb-1" style={{ color: 'var(--ff-text-primary)' }}>
          {t('adjustDialog.title')}
        </h2>
        <p id="adjust-opening-message" className="text-sm mb-4" style={{ color: 'var(--ff-text-muted)' }}>
          {t(adjustment.difference >= 0 ? 'adjustDialog.messageAdd' : 'adjustDialog.messageSubtract', {
            amount: money(Math.abs(adjustment.difference)),
            name:   account.name,
          })}
        </p>

        <dl
          data-testid="adjust-opening-summary"
          className="text-[13px] mb-3 rounded-xl overflow-hidden"
          style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)' }}
        >
          <div className="flex justify-between gap-3 px-3 py-2.5" style={rowStyle}>
            <dt style={{ color: 'var(--ff-text-muted)' }}>{t('adjustDialog.initialBalance')}</dt>
            <dd className="text-right tabular-nums" style={{ color: 'var(--ff-text-primary)' }}>
              {money(account.initialBalance)} →{' '}
              <strong style={{ color: 'var(--ff-brand-ink)' }}>{money(adjustment.newInitialBalance)}</strong>
            </dd>
          </div>
          <div className="flex justify-between gap-3 px-3 py-2.5" style={rowStyle}>
            <dt style={{ color: 'var(--ff-text-muted)' }}>{t('adjustDialog.validSince')}</dt>
            <dd className="text-right tabular-nums" style={{ color: 'var(--ff-text-primary)' }}>
              {account.initialBalanceDate
                ? t('adjustDialog.unchanged', { date: formatDate(account.initialBalanceDate, i18n.language) })
                : t('adjustDialog.noDate')}
            </dd>
          </div>
          <div className="flex justify-between gap-3 px-3 py-2.5" style={rowStyle}>
            <dt style={{ color: 'var(--ff-text-muted)' }}>{t('adjustDialog.currentBalance')}</dt>
            <dd className="text-right tabular-nums" style={{ color: 'var(--ff-text-primary)' }}>
              {money(account.balance)} →{' '}
              <strong style={{ color: 'var(--ff-brand-ink)' }}>{money(adjustment.newBalance)}</strong>
            </dd>
          </div>
          <div className="flex justify-between gap-3 px-3 py-2.5">
            <dt style={{ color: 'var(--ff-text-muted)' }}>{t('adjustDialog.statement', { date: statementDate })}</dt>
            <dd className="text-right tabular-nums" style={{ color: 'var(--ff-income)' }}>
              {t('adjustDialog.willMatch', { amount: money(reconciliation.statementBalance ?? 0) })}
            </dd>
          </div>
        </dl>

        <p className="flex items-start gap-1.5 text-xs mb-5" style={{ color: 'var(--ff-text-muted)' }}>
          <Info size={13} className="flex-shrink-0 mt-0.5" />
          {t('adjustDialog.warning')}
        </p>

        <div className="flex justify-end flex-wrap gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={setOpening.isPending}
            className="h-9 max-md:h-11 px-4 rounded-xl text-sm disabled:opacity-50"
            style={{ color: 'var(--ff-text-muted)' }}
          >
            {t('adjustDialog.cancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={setOpening.isPending}
            className="h-9 max-md:h-11 px-5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
            style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
          >
            {setOpening.isPending ? t('adjustDialog.confirming') : t('adjustDialog.confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
