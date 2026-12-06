import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLogout } from '@/features/auth/api/useAuth'
import TwoFactorSetupFlow from '../components/TwoFactorSetupFlow'

// Configuração obrigatória: Admin sem 2FA só enxerga esta tela (o PrivateRoute redireciona para cá)
export default function TwoFactorSetupPage() {
  const { t } = useTranslation('twofactor')
  const navigate = useNavigate()
  const { mutate: logout, isPending } = useLogout()

  return (
    <div className="w-full">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold" style={{ color: 'var(--ff-text-primary)', letterSpacing: '-0.025em' }}>
          {t('forced.title')}
        </h1>
        <p className="mt-2" style={{ color: 'var(--ff-text-muted)' }}>
          {t('forced.subtitle')}
        </p>
      </div>

      <TwoFactorSetupFlow onDone={() => navigate('/dashboard', { replace: true })} />

      <div className="mt-8 pt-6 text-center" style={{ borderTop: '1px solid var(--ff-border-strong)' }}>
        <button
          type="button"
          onClick={() => logout()}
          disabled={isPending}
          className="text-sm font-semibold disabled:opacity-50"
          style={{ color: 'var(--ff-text-secondary)' }}
        >
          {t('forced.logout')}
        </button>
      </div>
    </div>
  )
}
