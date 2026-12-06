import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useLogin } from '../api/useAuth'
import { isTwoFactorChallenge } from '../types/auth.types'
import TwoFactorChallengeForm from '@/features/twofactor/components/TwoFactorChallengeForm'

// As mensagens de validação seguem o idioma ativo: o schema é montado com o `t` do componente
const buildSchema = (t: TFunction) => z.object({
  email:    z.string().email(t('validation.emailInvalid')),
  password: z.string().min(1, t('validation.passwordRequired')),
})
type FormData = z.infer<ReturnType<typeof buildSchema>>

const inputStyle: React.CSSProperties = {
  width: '100%', background: 'var(--ff-bg-card)',
  border: '1px solid var(--ff-border-strong)', borderRadius: '12px',
  padding: '11px 16px', color: 'var(--ff-text-primary)',
  fontSize: '14px', outline: 'none', transition: 'border-color 0.15s', height: '48px',
}

export default function LoginPage() {
  const { t }                           = useTranslation('auth')
  const [showPassword, setShowPassword] = useState(false)
  const [challengeToken, setChallengeToken] = useState<string | null>(null)
  const { mutate: login, isPending }    = useLogin()
  const schema                          = useMemo(() => buildSchema(t), [t])

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  // Conta com 2FA: a senha estava certa, falta o código (2º passo)
  if (challengeToken) {
    return <TwoFactorChallengeForm challengeToken={challengeToken} onBack={() => setChallengeToken(null)} />
  }

  return (
    <div className="w-full">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold" style={{ color: 'var(--ff-text-primary)', letterSpacing: '-0.025em' }}>
          {t('login.title')}
        </h1>
        <p className="mt-2" style={{ color: 'var(--ff-text-muted)' }}>
          {t('login.subtitle')}
        </p>
      </div>

      <form onSubmit={handleSubmit(d => login(d, {
        onSuccess: data => { if (isTwoFactorChallenge(data)) setChallengeToken(data.challengeToken) },
      }))} className="space-y-5">
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
            {t('login.email')}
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

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
              {t('login.password')}
            </label>
            <Link
              to="/forgot-password"
              className="text-[13px] font-semibold transition-colors"
              style={{ color: 'var(--ff-brand-ink)' }}
            >
              {t('login.forgotPassword')}
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              autoComplete="current-password"
              {...register('password')}
              style={{ ...inputStyle, paddingRight: '44px' }}
              onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
              onBlur={e => (e.target.style.borderColor = 'var(--ff-border-strong)')}
            />
            <button
              type="button"
              onClick={() => setShowPassword(p => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
              style={{ color: 'var(--ff-text-muted)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.password && <p className="text-xs" style={{ color: 'var(--ff-expense)' }}>{errors.password.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full h-12 rounded-xl font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
          onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand-hover)' }}
          onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand)' }}
        >
          {isPending
            ? <><Loader2 size={16} className="animate-spin" />{t('common:actions.loading')}</>
            : t('login.submit')
          }
        </button>
      </form>

      <p className="text-center text-sm mt-8 pt-6" style={{ color: 'var(--ff-text-secondary)', borderTop: '1px solid var(--ff-border-strong)' }}>
        {t('login.noAccount')}{' '}
        <Link to="/register" className="font-semibold transition-colors" style={{ color: 'var(--ff-brand-ink)' }}>
          {t('login.register')}
        </Link>
      </p>
    </div>
  )
}