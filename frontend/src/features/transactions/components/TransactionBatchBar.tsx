import { Pencil, Trash2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface TransactionBatchBarProps {
  count:    number
  onEdit:   () => void
  onDelete: () => void
  onClear:  () => void
}

// Barra flutuante que aparece enquanto há lançamentos selecionados na tabela
export default function TransactionBatchBar({ count, onEdit, onDelete, onClear }: TransactionBatchBarProps) {
  const { t } = useTranslation('transactions')

  return (
    <div
      role="toolbar"
      aria-label={t('batch.bar.label')}
      className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-xl items-center gap-2 rounded-2xl p-2 pl-4 shadow-[var(--ff-shadow-pop)] pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <span
        className="min-w-0 flex-1 truncate text-sm font-medium"
        style={{ color: 'var(--ff-text-primary)' }}
        aria-live="polite"
      >
        {t('batch.bar.selected', { count })}
      </span>

      <button
        type="button"
        onClick={onEdit}
        className="flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium sm:h-9"
        style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
      >
        <Pencil size={14} />
        {t('common:actions.edit')}
      </button>

      <button
        type="button"
        onClick={onDelete}
        className="flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium sm:h-9"
        style={{ background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', color: 'var(--ff-expense)', border: '1px solid color-mix(in srgb, var(--ff-expense) 30%, transparent)' }}
      >
        <Trash2 size={14} />
        {/* Em telas estreitas só o ícone: o texto continua para leitores de tela */}
        <span className="max-[420px]:sr-only">{t('common:actions.remove')}</span>
      </button>

      <button
        type="button"
        onClick={onClear}
        aria-label={t('batch.bar.clear')}
        title={t('batch.bar.clear')}
        className="flex h-10 w-10 items-center justify-center rounded-xl sm:h-9 sm:w-9"
        style={{ color: 'var(--ff-text-muted)' }}
      >
        <X size={16} />
      </button>
    </div>
  )
}
