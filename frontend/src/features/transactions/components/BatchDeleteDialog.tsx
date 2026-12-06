import { Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { TransactionType } from '@/features/categories/types/category.types'
import { resolveType } from '@/lib/enumUtils'
import { useBatchDeleteTransactions } from '../api/useTransactions'
import type { Transaction } from '../types/transaction.types'

interface BatchDeleteDialogProps {
  transactions: Transaction[]
  onClose:      () => void
  onDone:       () => void
}

export default function BatchDeleteDialog({ transactions, onClose, onDone }: BatchDeleteDialogProps) {
  const { t } = useTranslation('transactions')
  const batchDelete = useBatchDeleteTransactions()

  const count         = transactions.length
  const hasSeries     = transactions.some(tx => tx.recurrenceGroupId || tx.installmentGroupId)
  const hasLinkedPair = transactions.some(tx => resolveType(tx.type) === TransactionType.Transfer && tx.transferLinkId)

  function handleDelete() {
    batchDelete.mutate(
      transactions.map(tx => tx.id),
      { onSuccess: () => { onDone(); onClose() } },
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="batch-delete-title"
        className="w-full max-w-md rounded-2xl p-6 shadow-[var(--ff-shadow-pop)]"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div
          className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl"
          style={{ background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-expense) 20%, transparent)' }}
        >
          <Trash2 size={22} style={{ color: 'var(--ff-expense)' }} />
        </div>

        <h2 id="batch-delete-title" className="mb-1 text-lg font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
          {t('batch.delete.title', { count })}
        </h2>
        <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>
          {t('batch.delete.warning')}
        </p>

        {(hasSeries || hasLinkedPair) && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs" style={{ color: 'var(--ff-text-muted)' }}>
            {hasSeries && (
              <li>{t('batch.delete.keepSeries')}</li>
            )}
            {hasLinkedPair && (
              <li>{t('batch.delete.unlinkNote')}</li>
            )}
          </ul>
        )}

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl px-4 py-2.5 text-sm font-medium"
            style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={batchDelete.isPending}
            className="flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
            style={{ background: 'var(--ff-expense)', color: 'var(--ff-on-expense)' }}
          >
            {batchDelete.isPending ? t('common:actions.removing') : t('common:actions.remove')}
          </button>
        </div>
      </div>
    </div>
  )
}
