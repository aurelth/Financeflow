import { useMemo } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { TFunction } from 'i18next'
import { Loader2 } from 'lucide-react'
import ColorPicker from './ColorPicker'
import IconPicker from './IconPicker'
import { TransactionType, type Category } from '../types/category.types'

const makeSchema = (t: TFunction) => z.object({
  name:  z.string().min(2, t('validation.min')).max(100, t('validation.max')),
  icon:  z.string().min(1, t('validation.iconRequired')),
  color: z.string().regex(/^#([A-Fa-f0-9]{6})$/, t('validation.invalidColor')),
  type:  z.union([z.nativeEnum(TransactionType), z.string()]).transform(val =>
    typeof val === 'string' && isNaN(Number(val))
      ? TransactionType[val as keyof typeof TransactionType]
      : Number(val) as TransactionType
  ),
})

// Entrada (o que o formulário guarda) e saída (o que o zod devolve após o transform) são tipos distintos
type Schema    = ReturnType<typeof makeSchema>
type FormInput = z.input<Schema>
type FormData  = z.output<Schema>

interface CategoryFormProps {
  category?:  Category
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
  transition:   'border-color 0.15s',
}

const labelStyle: React.CSSProperties = {
  display:      'block',
  fontSize:     '13px',
  color:        'var(--ff-text-secondary)',
  marginBottom: '6px',
}

export default function CategoryForm({ category, onSubmit, isPending, onCancel }: CategoryFormProps) {
  const { t } = useTranslation('categories')
  const isEditing = !!category
  const schema = useMemo(() => makeSchema(t), [t])

  const { register, handleSubmit, control, formState: { errors } } = useForm<FormInput, unknown, FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name:  category?.name  ?? '',
      icon:  category?.icon  ?? '📁',
      color: category?.color ?? '#10b981',
      type:  category
        ? TransactionType[category.type as unknown as keyof typeof TransactionType] ?? category.type
        : TransactionType.Expense,
    },
  })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">

      {/* Nome */}
      <div className="space-y-1.5">
        <label style={labelStyle}>{t('fields.name')}</label>
        <input
          {...register('name')}
          placeholder={t('form.namePlaceholder')}
          style={inputStyle}
          onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
          onBlur={e => (e.target.style.borderColor = 'var(--ff-border)')}
        />
        {errors.name && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.name.message}</p>}
      </div>

      {/* Tipo — apenas no modo criação */}
      {!isEditing && (
        <div className="space-y-1.5">
          <label style={labelStyle}>{t('fields.type')}</label>
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <div className="flex gap-2">
                {[
                  { label: t('types.income'),  value: TransactionType.Income  },
                  { label: t('types.expense'), value: TransactionType.Expense },
                ].map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => field.onChange(opt.value)}
                    className="flex-1 py-2 rounded-xl text-sm font-medium transition-all duration-200"
                    style={field.value === opt.value
                      ? opt.value === TransactionType.Income
                        ? { background: 'color-mix(in srgb, var(--ff-income) 10%, transparent)', color: 'var(--ff-income)', border: '1px solid color-mix(in srgb, var(--ff-income) 40%, transparent)' }
                        : { background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', color: 'var(--ff-expense)', border: '1px solid color-mix(in srgb, var(--ff-expense) 40%, transparent)' }
                      : { background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-muted)', border: '1px solid var(--ff-border)' }
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          />
        </div>
      )}

      {/* Ícone */}
      <div className="space-y-1.5">
        <label style={labelStyle}>{t('fields.icon')}</label>
        <Controller
          name="icon"
          control={control}
          render={({ field }) => <IconPicker value={field.value} onChange={field.onChange} />}
        />
        {errors.icon && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.icon.message}</p>}
      </div>

      {/* Cor */}
      <div className="space-y-1.5">
        <label style={labelStyle}>{t('fields.color')}</label>
        <Controller
          name="color"
          control={control}
          render={({ field }) => <ColorPicker value={field.value} onChange={field.onChange} />}
        />
        {errors.color && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.color.message}</p>}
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