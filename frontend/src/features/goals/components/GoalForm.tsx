import { useMemo } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useLocale } from '@/hooks/useLocale'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import DatePicker from '@/components/ui/DatePicker'
import type { GoalProgressResultDto } from '../types/goal.types'

const EMOJIS = [
  '🎯', '✈️', '🚗', '🏠', '💻', '📱', '🎓', '💍',
  '🏖️', '🚀', '💰', '🏋️', '🎸', '🌍', '🛒', '🏥',
  '🎁', '🐶', '🌱', '⭐', '🏆', '🎨', '📚', '🛡️',
]

const makeSchema = (t: TFunction) => z.object({
  name:                z.string().min(2, t('validation.nameMin')).max(100, t('validation.nameMax')),
  targetAmount:        z.number({ error: t('validation.amountRequired') }).positive(t('validation.positive')),
  monthlyContribution: z.number({ error: t('validation.amountRequired') }).positive(t('validation.positive')),
  deadline:            z.string().min(1, t('validation.deadlineRequired')),
  emoji:               z.string().min(1, t('validation.emojiRequired')),
}).refine(d => d.monthlyContribution <= d.targetAmount, {
  message: t('validation.contributionTooHigh'),
  path:    ['monthlyContribution'],
}).refine(d => new Date(d.deadline) > new Date(), {
  message: t('validation.deadlineFuture'),
  path:    ['deadline'],
})

type FormData = z.infer<ReturnType<typeof makeSchema>>

interface GoalFormProps {
  goal?:      GoalProgressResultDto
  onSubmit:   (data: FormData) => void
  isPending:  boolean
  onCancel:   () => void
}

const inputStyle: React.CSSProperties = {
  width:        '100%',
  background:   'var(--ff-bg-elevated)',
  border:       '1px solid var(--ff-border)',
  borderRadius: '10px',
  padding:      '9px 14px',
  color:        'var(--ff-text-primary)',
  fontSize:     '14px',
  outline:      'none',
}

const labelStyle: React.CSSProperties = {
  display:      'block',
  fontSize:     '13px',
  color:        'var(--ff-text-secondary)',
  marginBottom: '6px',
}

export default function GoalForm({ goal, onSubmit, isPending, onCancel }: GoalFormProps) {
  const { t } = useTranslation('goals')
  const { currencySymbol } = useLocale()
  const isEditing = !!goal
  const schema = useMemo(() => makeSchema(t), [t])

  const { register, handleSubmit, control, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name:                goal?.name                ?? '',
      targetAmount:        goal?.targetAmount        ?? undefined,
      monthlyContribution: goal?.monthlyContribution ?? undefined,
      deadline:            goal?.deadline
        ? new Date(goal.deadline).toISOString().split('T')[0]
        : '',
      emoji: goal?.emoji ?? '🎯',
    },
  })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

      {/* Emoji */}
      <div className="space-y-1.5">
        <label style={labelStyle}>{t('form.emoji')}</label>
        <Controller
          name="emoji"
          control={control}
          render={({ field }) => (
            <div className="flex flex-wrap gap-1.5">
              {EMOJIS.map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => field.onChange(emoji)}
                  className="w-9 h-9 rounded-lg text-lg flex items-center justify-center transition-all"
                  style={field.value === emoji
                    ? { background: 'var(--ff-brand-soft)', outline: '1px solid color-mix(in srgb, var(--ff-income) 40%, transparent)', transform: 'scale(1.1)' }
                    : { background: 'var(--ff-bg-elevated)' }
                  }
                  onMouseEnter={e => { if (field.value !== emoji) e.currentTarget.style.background = 'var(--ff-border)' }}
                  onMouseLeave={e => { if (field.value !== emoji) e.currentTarget.style.background = 'var(--ff-bg-elevated)' }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        />
        {errors.emoji && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.emoji.message}</p>}
      </div>

      {/* Nome */}
      <div className="space-y-1.5">
        <label style={labelStyle}>{t('form.name')}</label>
        <input
          {...register('name')}
          placeholder={t('form.namePlaceholder')}
          style={inputStyle}
          onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
          onBlur={e => (e.target.style.borderColor = 'var(--ff-border)')}
        />
        {errors.name && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.name.message}</p>}
      </div>

      {/* Valor alvo e contribuição mensal */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label style={labelStyle}>{t('form.targetAmount', { currency: currencySymbol })}</label>
          <input
            {...register('targetAmount', { valueAsNumber: true })}
            type="number"
            step="0.01"
            placeholder="5000"
            style={inputStyle}
            onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
            onBlur={e => (e.target.style.borderColor = 'var(--ff-border)')}
          />
          {errors.targetAmount && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.targetAmount.message}</p>}
        </div>

        <div className="space-y-1.5">
          <label style={labelStyle}>{t('form.monthlyContribution', { currency: currencySymbol })}</label>
          <input
            {...register('monthlyContribution', { valueAsNumber: true })}
            type="number"
            step="0.01"
            placeholder="400"
            style={inputStyle}
            onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
            onBlur={e => (e.target.style.borderColor = 'var(--ff-border)')}
          />
          {errors.monthlyContribution && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.monthlyContribution.message}</p>}
        </div>
      </div>

      {/* Prazo */}
      <div className="space-y-1.5">
        <label style={labelStyle}>{t('form.deadline')}</label>
        <Controller
          name="deadline"
          control={control}
          render={({ field }) => (
            <DatePicker
              value={field.value ?? ''}
              onChange={field.onChange}
              placeholder={t('form.selectDate')}
            />
          )}
        />
        {errors.deadline && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.deadline.message}</p>}
      </div>

      {/* Ações */}
      <div className="flex gap-3 pt-2">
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
          type="submit"
          disabled={isPending}
          className="flex-1 h-10 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
          style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
          onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand-hover)' }}
          onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand)' }}
        >
          {isPending
            ? <span className="flex items-center justify-center gap-2"><Loader2 size={15} className="animate-spin" />{t('common:actions.saving')}</span>
            : isEditing ? t('form.saveChanges') : t('form.create')
          }
        </button>
      </div>
    </form>
  )
}