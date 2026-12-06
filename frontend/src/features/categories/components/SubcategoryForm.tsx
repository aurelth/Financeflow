import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { TFunction } from 'i18next'
import { Loader2 } from 'lucide-react'
import type { Subcategory } from '../types/category.types'

const makeSchema = (t: TFunction) => z.object({
  name: z.string().min(2, t('validation.min')).max(100, t('validation.max')),
})

type FormData = z.infer<ReturnType<typeof makeSchema>>

interface SubcategoryFormProps {
  subcategory?: Subcategory
  isPending:    boolean
  onSubmit:     (data: FormData) => void
  onCancel:     () => void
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
  transition:   'border-color 0.15s',
}

export default function SubcategoryForm({ subcategory, isPending, onSubmit, onCancel }: SubcategoryFormProps) {
  const { t } = useTranslation('categories')
  const isEditing = !!subcategory
  const schema = useMemo(() => makeSchema(t), [t])

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: subcategory?.name ?? '' },
  })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <label
          className="block text-sm"
          style={{ color: 'var(--ff-text-secondary)' }}
        >
          {t('fields.name')}
        </label>
        <input
          {...register('name')}
          placeholder={t('form.subNamePlaceholder')}
          style={inputStyle}
          onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
          onBlur={e => (e.target.style.borderColor = 'var(--ff-border)')}
        />
        {errors.name && (
          <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.name.message}</p>
        )}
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
          type="submit"
          disabled={isPending}
          className="flex-1 h-10 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
          style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
          onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand-hover)' }}
          onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand)' }}
        >
          {isPending
            ? <span className="flex items-center justify-center gap-2"><Loader2 size={15} className="animate-spin" />{t('common:actions.saving')}</span>
            : isEditing ? t('form.saveChanges') : t('common:actions.add')
          }
        </button>
      </div>
    </form>
  )
}