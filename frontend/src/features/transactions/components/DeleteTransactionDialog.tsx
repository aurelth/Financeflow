import { Trash2, RefreshCw, CreditCard } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useDeleteTransaction } from '../api/useTransactions'
import type { Transaction } from '../types/transaction.types'

interface DeleteTransactionDialogProps {
  transaction: Transaction
  onClose:     () => void
  // Chamado quando a exclusão deu certo, antes de fechar (a página tira o lançamento da seleção em lote)
  onDeleted?:  () => void
}

export default function DeleteTransactionDialog({ transaction, onClose, onDeleted }: DeleteTransactionDialogProps) {
  const { t } = useTranslation('transactions')
  const deleteTransaction = useDeleteTransaction()
  const isParcela         = !!transaction.installmentGroupId
  const isRecorrente      = !!transaction.recurrenceGroupId || isParcela

  function handleDelete(deleteFuture: boolean) {
    deleteTransaction.mutate(
      { id: transaction.id, deleteFuture },
      { onSuccess: () => { onDeleted?.(); onClose() } },
    )
  }

  // Modal de escolha para recorrentes
  if (isRecorrente) {
    return (
      <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
        <div
          className="rounded-2xl p-6 w-full max-w-md shadow-[var(--ff-shadow-pop)]"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
            style={{ background: 'var(--ff-brand-soft)', border: '1px solid color-mix(in srgb, var(--ff-income) 20%, transparent)' }}
          >
            {isParcela
              ? <CreditCard size={22} style={{ color: 'var(--ff-transfer)' }} />
              : <RefreshCw size={22} style={{ color: 'var(--ff-brand-ink)' }} />}
          </div>

          <h2 className="font-semibold text-lg mb-1" style={{ color: 'var(--ff-text-primary)' }}>
            {isParcela ? t('installments.deleteTitle') : t('delete.recurringTitle')}
          </h2>
          <p className="text-sm mb-6" style={{ color: 'var(--ff-text-muted)' }}>
            <span className="font-medium" style={{ color: 'var(--ff-text-primary)' }}>
              "{transaction.description || t('delete.fallbackName')}"
            </span>{' '}
            {isParcela ? t('installments.deleteBody') : t('delete.recurringBody')}
          </p>

          <div className="flex flex-col gap-2">
            <button
              onClick={() => handleDelete(false)}
              disabled={deleteTransaction.isPending}
              className="w-full px-4 py-3 rounded-xl text-sm font-medium transition-colors text-left disabled:opacity-50"
              style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-primary)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              <p className="font-semibold">{isParcela ? t('installments.deleteOnly') : t('form.propagate.only')}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
                {isParcela ? t('installments.deleteOnlyDesc') : t('delete.onlyDesc')}
              </p>
            </button>
            <button
              onClick={() => handleDelete(true)}
              disabled={deleteTransaction.isPending}
              className="w-full px-4 py-3 rounded-xl text-sm font-medium transition-colors text-left disabled:opacity-50"
              style={{
                border:     '1px solid color-mix(in srgb, var(--ff-expense) 30%, transparent)',
                background: 'color-mix(in srgb, var(--ff-expense) 5%, transparent)',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-expense) 10%, transparent)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-expense) 5%, transparent)')}
            >
              <p className="font-semibold" style={{ color: 'var(--ff-expense)' }}>
                {isParcela ? t('installments.deleteFuture') : t('form.propagate.future')}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
                {isParcela ? t('installments.deleteFutureDesc') : t('delete.futureDesc')}
              </p>
            </button>
            <button
              onClick={onClose}
              className="w-full px-4 py-2.5 rounded-xl text-sm transition-colors mt-1"
              style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-muted)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              {t('common:actions.cancel')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Modal padrão para não recorrentes
  return (
    <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
      <div
        className="rounded-2xl p-6 w-full max-w-md shadow-[var(--ff-shadow-pop)]"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
          style={{ background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-expense) 20%, transparent)' }}
        >
          <Trash2 size={22} style={{ color: 'var(--ff-expense)' }} />
        </div>

        <h2 className="font-semibold text-lg mb-1" style={{ color: 'var(--ff-text-primary)' }}>
          {t('delete.title')}
        </h2>
        <p className="text-sm mb-6" style={{ color: 'var(--ff-text-muted)' }}>
          {t('delete.confirmPrefix')}{' '}
          <span className="font-medium" style={{ color: 'var(--ff-text-primary)' }}>
            "{transaction.description || t('delete.fallbackNameLower')}"
          </span>
          {t('delete.confirmSuffix')}
        </p>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
            style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          >
            {t('common:actions.cancel')}
          </button>
          <button
            onClick={() => handleDelete(false)}
            disabled={deleteTransaction.isPending}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
            style={{ background: 'var(--ff-expense)', color: 'var(--ff-on-expense)' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-expense-hover)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'var(--ff-expense)')}
          >
            {deleteTransaction.isPending ? t('common:actions.removing') : t('common:actions.remove')}
          </button>
        </div>
      </div>
    </div>
  )
}