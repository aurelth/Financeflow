import { useState } from 'react'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'
import { useCategories } from '../../categories/api/useCategories'
import { useCreateBudget, useUpdateBudget } from '../api/useBudgets'
import { TransactionType } from '../../categories/types/category.types'
import CategoryIcon from '../../categories/components/CategoryIcon'
import type { Budget, CreateBudgetRequest } from '../types/budget.types'

interface BudgetFormProps {
  budget?:  Budget
  month:    number
  year:     number
  onClose:  () => void
}

const inputStyle: React.CSSProperties = {
  width:        '100%',
  background:   'var(--ff-bg-elevated)',
  border:       '1px solid var(--ff-border)',
  borderRadius: '12px',
  padding:      '10px 16px',
  color:        'var(--ff-text-primary)',
  fontSize:     '14px',
  outline:      'none',
  transition:   'border-color 0.15s',
}

export default function BudgetForm({ budget, month, year, onClose }: BudgetFormProps) {
  const { t } = useTranslation('budgets')
  const { currencySymbol, formatMonthYear, formatNumber } = useLocale()
  const isEditing = !!budget

  const [categoryId,  setCategoryId]  = useState(budget?.categoryId  ?? '')
  const [limitAmount, setLimitAmount] = useState(budget?.limitAmount ?? 0)

  const { data: categories = [] } = useCategories()
  const expenseCategories = categories.filter(c => c.type === TransactionType.Expense)

  const createBudget = useCreateBudget()
  const updateBudget = useUpdateBudget(budget?.id ?? '')
  const isPending    = createBudget.isPending || updateBudget.isPending

  function handleSubmit() {
    if (!categoryId || limitAmount <= 0) return
    if (isEditing) {
      updateBudget.mutate({ limitAmount }, { onSuccess: onClose })
    } else {
      const data: CreateBudgetRequest = { categoryId, month, year, limitAmount }
      createBudget.mutate(data, { onSuccess: onClose })
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
      <div
        className="w-full max-w-md rounded-2xl shadow-[var(--ff-shadow-pop)]"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom: '1px solid var(--ff-border)' }}
        >
          <h2 className="font-semibold text-lg" style={{ color: 'var(--ff-text-primary)' }}>
            {isEditing ? t('actions.edit') : t('actions.add')}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-all"
            style={{ color: 'var(--ff-text-muted)' }}
            onMouseEnter={e => {
              e.currentTarget.style.color = 'var(--ff-text-primary)'
              e.currentTarget.style.background = 'var(--ff-bg-elevated)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.color = 'var(--ff-text-muted)'
              e.currentTarget.style.background = 'transparent'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">

          {/* Período */}
          <div
            className="rounded-xl px-4 py-2.5"
            style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)' }}
          >
            <span
              className="text-xs uppercase tracking-wide"
              style={{ color: 'var(--ff-text-muted)' }}
            >
              {t('fields.period')}
            </span>
            <p className="text-sm font-medium mt-0.5" style={{ color: 'var(--ff-text-primary)' }}>
              {formatMonthYear(month, year)}
            </p>
          </div>

          {/* Categoria — só na criação */}
          {!isEditing && (
            <div>
              <label
                className="text-xs font-medium uppercase tracking-wide mb-1.5 block"
                style={{ color: 'var(--ff-text-muted)' }}
              >
                {t('form.category')}
              </label>
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {expenseCategories.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setCategoryId(cat.id)}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-all"
                    style={categoryId === cat.id
                      ? { border: '1px solid color-mix(in srgb, var(--ff-income) 50%, transparent)', background: 'var(--ff-brand-soft)', color: 'var(--ff-text-primary)' }
                      : { border: '1px solid var(--ff-border)', background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-muted)' }
                    }
                    onMouseEnter={e => { if (categoryId !== cat.id) e.currentTarget.style.borderColor = 'var(--ff-border-strong)' }}
                    onMouseLeave={e => { if (categoryId !== cat.id) e.currentTarget.style.borderColor = 'var(--ff-border)' }}
                  >
                    <CategoryIcon icon={cat.icon} color={cat.color} size={16} />
                    <span className="truncate">{cat.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Limite */}
          <div>
            <label
              className="text-xs font-medium uppercase tracking-wide mb-1.5 block"
              style={{ color: 'var(--ff-text-muted)' }}
            >
              {t('form.limit', { currency: currencySymbol })}
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={limitAmount || ''}
              onChange={e => setLimitAmount(Number(e.target.value))}
              placeholder={formatNumber(0, 2)}
              style={inputStyle}
              onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
              onBlur={e => (e.target.style.borderColor = 'var(--ff-border)')}
            />
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex gap-3 px-6 py-4"
          style={{ borderTop: '1px solid var(--ff-border)' }}
        >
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
            onClick={handleSubmit}
            disabled={isPending || !categoryId || limitAmount <= 0}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
            style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
            onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand-hover)' }}
            onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand)' }}
          >
            {isPending ? t('common:actions.saving') : isEditing ? t('common:actions.update') : t('common:actions.create')}
          </button>
        </div>
      </div>
    </div>
  )
}