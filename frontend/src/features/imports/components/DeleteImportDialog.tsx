import { Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { BankImportDto } from '../types/imports.types'

interface DeleteImportDialogProps {
  item:       BankImportDto
  isDeleting: boolean
  onConfirm:  () => void
  onClose:    () => void
}

// Importação já confirmada tem lançamentos na conta: excluí-la leva esses lançamentos junto (é o que
// permite importar o mesmo arquivo de novo), então o aviso diz isso com todas as letras
export default function DeleteImportDialog({ item, isDeleting, onConfirm, onClose }: DeleteImportDialogProps) {
  const { t } = useTranslation('imports')
  const hasTransactions = item.imported > 0

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-import-title"
        className="rounded-2xl p-6 w-full max-w-md shadow-[var(--ff-shadow-pop)]"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
          style={{ background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-expense) 20%, transparent)' }}
        >
          <Trash2 size={22} style={{ color: 'var(--ff-expense)' }} />
        </div>

        <h2 id="delete-import-title" className="font-semibold text-lg mb-1" style={{ color: 'var(--ff-text-primary)' }}>
          {t('delete.title')}
        </h2>

        <p className="text-sm break-words" style={{ color: 'var(--ff-text-muted)' }}>
          {hasTransactions
            ? t('delete.messageConfirmed', { file: item.fileName, count: item.imported })
            : t('delete.messagePending', { file: item.fileName })}
        </p>

        {hasTransactions && (
          <p className="text-xs mt-3" style={{ color: 'var(--ff-text-muted)' }}>
            {t('delete.transferNote')}
          </p>
        )}

        <div className="flex gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
            style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
            style={{ background: 'var(--ff-expense)', color: 'var(--ff-on-expense)' }}
            onMouseEnter={e => { if (!isDeleting) e.currentTarget.style.background = 'var(--ff-expense-hover)' }}
            onMouseLeave={e => { if (!isDeleting) e.currentTarget.style.background = 'var(--ff-expense)' }}
          >
            {isDeleting ? t('common:actions.removing') : t('delete.confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
