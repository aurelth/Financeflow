import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useResetPassword } from '../api/useAuth'

const buildSchema = (t: TFunction) => z.object({
  newPassword: z.string()
    .min(8, t('validation.passwordMin'))
    .regex(/[A-Z]/, t('validation.passwordUpper'))
    .regex(/[0-9]/, t('validation.passwordNumber'))
    .regex(/[^a-zA-Z0-9]/, t('validation.passwordSymbol')),
  confirmPassword: z.string(),
}).refine(d => d.newPassword === d.confirmPassword, { message: t('validation.passwordsMismatch'), path: ['confirmPassword'] })

type FormData = z.infer<ReturnType<typeof buildSchema>>

const inputStyle: React.CSSProperties = {
  width: '100%', background: 'var(--ff-bg-card)',
  border: '1px solid var(--ff-border-strong)', borderRadius: '12px',
  padding: '11px 16px', color: 'var(--ff-text-primary)',
  fontSize: '14px', outline: 'none', transition: 'border-color 0.15s', height: '48px',
}

export default function ResetPasswordPage() {
  const { t }                                = useTranslation('auth')
  const [searchParams]                       = useSearchParams()
  const token                                = searchParams.get('token') ?? ''
  const { mutate: resetPassword, isPending } = useResetPassword()

  const schema = useMemo(() => buildSchema(t), [t])
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = (data: FormData) =>
    resetPassword({ token, newPassword: data.newPassword, confirmPassword: data.confirmPassword })

  if (!token) {
    return (
      <div className="w-full max-w-md mx-auto text-center">
        <p className="mb-4" style={{ color: 'var(--ff-expense)' }}>{t('resetPassword.invalidLink')}</p>
        <Link to="/login" className="text-sm transition-colors" style={{ color: 'var(--ff-brand-ink)' }}>
          {t('resetPassword.backToLogin')}
        </Link>
      </div>
    )
  }

  return (
    <div className="w-full">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
          {t('resetPassword.title')}
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ff-text-muted)' }}>
          {t('resetPassword.subtitle')}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          {/* htmlFor + id */}
          <label htmlFor="newPassword" className="block text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
            {t('resetPassword.password')}
          </label>
          <input
            id="newPassword"
            type="password"
            placeholder="••••••••"
            autoComplete="new-password"
            {...register('newPassword')}
            style={inputStyle}
            onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
            onBlur={e => (e.target.style.borderColor = 'var(--ff-border-strong)')}
          />
          {errors.newPassword && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.newPassword.message}</p>}
        </div>

        <div className="space-y-1.5">
          {/* htmlFor + id */}
          <label htmlFor="confirmPassword" className="block text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
            {t('resetPassword.confirmPassword')}
          </label>
          <input
            id="confirmPassword"
            type="password"
            placeholder="••••••••"
            autoComplete="new-password"
            {...register('confirmPassword')}
            style={inputStyle}
            onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
            onBlur={e => (e.target.style.borderColor = 'var(--ff-border-strong)')}
          />
          {errors.confirmPassword && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.confirmPassword.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full h-12 rounded-xl font-semibold transition-colors disabled:opacity-50"
          style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
          onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand-hover)' }}
          onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand)' }}
        >
          {isPending ? t('resetPassword.submitting') : t('resetPassword.submit')}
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
          {t('resetPassword.backToLogin')}
        </Link>
      </div>
    </div>
  )
}