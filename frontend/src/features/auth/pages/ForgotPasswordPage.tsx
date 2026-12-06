import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useForgotPassword } from '../api/useAuth'

const buildSchema = (t: TFunction) => z.object({ email: z.string().email(t('validation.emailInvalid')) })
type FormData = z.infer<ReturnType<typeof buildSchema>>

const inputStyle: React.CSSProperties = {
  width: '100%', background: 'var(--ff-bg-card)',
  border: '1px solid var(--ff-border-strong)', borderRadius: '12px',
  padding: '11px 16px', color: 'var(--ff-text-primary)',
  fontSize: '14px', outline: 'none', transition: 'border-color 0.15s', height: '48px',
}

export default function ForgotPasswordPage() {
  const { t } = useTranslation('auth')
  const { mutate: forgotPassword, isPending } = useForgotPassword()
  const schema = useMemo(() => buildSchema(t), [t])
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) })

  return (
    <div className="w-full">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
          {t('forgotPassword.title')}
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ff-text-muted)' }}>
          {t('forgotPassword.subtitle')}
        </p>
      </div>

      <form onSubmit={handleSubmit(d => forgotPassword(d))} className="space-y-4">
        <div className="space-y-1.5">
          {/* htmlFor + id */}
          <label htmlFor="email" className="block text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
            {t('forgotPassword.email')}
          </label>
          <input
            id="email"
            type="email"
            placeholder={t('emailPlaceholder')}
            autoComplete="email"
            {...register('email')}
            style={inputStyle}
            onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
            onBlur={e => (e.target.style.borderColor = 'var(--ff-border-strong)')}
          />
          {errors.email && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.email.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full h-12 rounded-xl font-semibold transition-colors disabled:opacity-50"
          style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
          onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand-hover)' }}
          onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand)' }}
        >
          {isPending ? t('forgotPassword.submitting') : t('forgotPassword.submit')}
        </button>
      </form>

      <div className="mt-6 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-sm transition-colors"
          style={{ color: 'var(--ff-text-muted)' }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-text-primary)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
        >
          <ArrowLeft size={14} />
          {t('forgotPassword.backToLogin')}
        </Link>
      </div>
    </div>
  )
}