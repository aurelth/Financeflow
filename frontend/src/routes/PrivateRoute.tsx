import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

const TWO_FACTOR_SETUP_PATH = '/two-factor-setup'

export default function PrivateRoute() {
  const { isAuthenticated, user } = useAuthStore()
  const { pathname } = useLocation()

  if (!isAuthenticated) return <Navigate to="/login" replace />

  // Admin sem 2FA: só a tela de configuração fica liberada até ele ativar
  if (user?.twoFactorSetupRequired && pathname !== TWO_FACTOR_SETUP_PATH) {
    return <Navigate to={TWO_FACTOR_SETUP_PATH} replace />
  }

  return <Outlet />
}
