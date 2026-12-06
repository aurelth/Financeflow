import { Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { GoalProgressResultDto } from '../types/goal.types'

interface DeleteGoalDialogProps {
  goal:      GoalProgressResultDto
  isPending: boolean
  onCancel:  () => void
  onConfirm: () => void
}

export default function DeleteGoalDialog({ goal, isPending, onCancel, onConfirm }: DeleteGoalDialogProps) {
  const { t } = useTranslation('goals')
  return (
    <div className="space-y-4">
      <p className="text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
        {t('delete.message', { name: `${goal.emoji} ${goal.name}` })}
      </p>

      <div className="flex gap-3">
        <button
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
          style={{ background: 'color-mix(in srgb, var(--ff-expense) 15%, transparent)', color: 'var(--ff-expense)', border: '1px solid color-mix(in srgb, var(--ff-expense) 30%, transparent)' }}
          onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-expense) 25%, transparent)' }}
          onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-expense) 15%, transparent)' }}
        >
          {isPending
            ? <span className="flex items-center justify-center gap-2"><Loader2 size={15} className="animate-spin" />{t('common:actions.removing')}</span>
            : t('actions.delete')
          }
        </button>
      </div>
    </div>
  )
}