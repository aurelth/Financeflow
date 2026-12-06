import { Loader2, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Subcategory } from '../types/category.types'

interface DeleteSubcategoryDialogProps {
  subcategory: Subcategory
  isPending:   boolean
  onConfirm:   () => void
  onCancel:    () => void
}

export default function DeleteSubcategoryDialog({ subcategory, isPending, onConfirm, onCancel }: DeleteSubcategoryDialogProps) {
  const { t } = useTranslation('categories')
  return (
    <div className="space-y-5">
      <div
        className="flex gap-3 p-4 rounded-xl"
        style={{ background: 'color-mix(in srgb, var(--ff-expense) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-expense) 20%, transparent)' }}
      >
        <TriangleAlert size={18} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--ff-expense)' }} />
        <div className="space-y-1">
          <p className="text-sm font-medium" style={{ color: 'var(--ff-text-primary)' }}>
            {t('delete.title', { name: subcategory.name })}
          </p>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ff-text-muted)' }}>
            {t('delete.subcategoryHint')}
          </p>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 h-10 rounded-xl text-sm font-medium transition-colors"
          style={{ background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-secondary)', border: '1px solid var(--ff-border)' }}
          onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-border)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
        >
          {t('common:actions.cancel')}
        </button>
        <button
          onClick={onConfirm}
          disabled={isPending}
          className="flex-1 h-10 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
          style={{ background: 'var(--ff-expense)', color: 'var(--ff-on-expense)' }}
          onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-expense-hover)' }}
          onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-expense)' }}
        >
          {isPending
            ? <span className="flex items-center justify-center gap-2"><Loader2 size={15} className="animate-spin" />{t('common:actions.removing')}</span>
            : t('delete.confirm')
          }
        </button>
      </div>
    </div>
  )
}