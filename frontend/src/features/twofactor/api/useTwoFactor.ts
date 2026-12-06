import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import api from '@/lib/axios'
import { useAuthStore } from '@/store/authStore'
import { useFinishLogin } from '@/features/auth/api/useFinishLogin'
import type { AuthResponse } from '@/features/auth/types/auth.types'
import type {
  EnableTwoFactorResult,
  RecoveryCodesResult,
  TwoFactorConfirmRequest,
  TwoFactorSetup,
  TwoFactorStatus,
  VerifyTwoFactorRequest,
} from '../types/twoFactor.types'

const STATUS_KEY = ['twofactor', 'status']

// GET /api/auth/2fa/status
export const useTwoFactorStatus = () => {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated)

  return useQuery({
    queryKey: STATUS_KEY,
    queryFn:  () => api.get<TwoFactorStatus>('/api/auth/2fa/status').then(r => r.data),
    enabled:  isAuthenticated,
  })
}

// POST /api/auth/2fa/verify — 2º passo do login (código do app ou de recuperação)
export const useVerifyTwoFactorLogin = () => {
  const finishLogin = useFinishLogin()

  return useMutation({
    mutationFn: (data: VerifyTwoFactorRequest) =>
      api.post<AuthResponse>('/api/auth/2fa/verify', data).then(r => r.data),
    onSuccess: data => finishLogin(data),
  })
}

// POST /api/auth/2fa/setup — gera o segredo (ainda não ativa nada)
export const useSetupTwoFactor = () =>
  useMutation({
    mutationFn: () => api.post<TwoFactorSetup>('/api/auth/2fa/setup').then(r => r.data),
  })

// POST /api/auth/2fa/enable — confirma o 1º código, ativa e devolve os códigos de recuperação + novos tokens
export const useEnableTwoFactor = () => {
  const setUser = useAuthStore(s => s.setUser)
  const qc      = useQueryClient()

  return useMutation({
    mutationFn: (code: string) =>
      api.post<EnableTwoFactorResult>('/api/auth/2fa/enable', { code }).then(r => r.data),
    onSuccess: data => {
      // O access token novo carrega a marca de 2FA (exigida das rotas de admin)
      setUser(data.auth.user, data.auth.accessToken)
      qc.invalidateQueries({ queryKey: STATUS_KEY })
      qc.invalidateQueries({ queryKey: ['user', 'profile'] })
      toast.success(i18n.t('twofactor:setup.enabledToast'))
    },
  })
}

// POST /api/auth/2fa/disable
export const useDisableTwoFactor = () => {
  const updateUser = useAuthStore(s => s.updateUser)
  const qc         = useQueryClient()

  return useMutation({
    mutationFn: (data: TwoFactorConfirmRequest) => api.post('/api/auth/2fa/disable', data),
    onSuccess: () => {
      const user = useAuthStore.getState().user
      if (user) updateUser({ ...user, twoFactorEnabled: false })
      qc.invalidateQueries({ queryKey: STATUS_KEY })
      qc.invalidateQueries({ queryKey: ['user', 'profile'] })
      toast.success(i18n.t('twofactor:confirm.disabledToast'))
    },
  })
}

// POST /api/auth/2fa/recovery-codes
export const useRegenerateRecoveryCodes = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: TwoFactorConfirmRequest) =>
      api.post<RecoveryCodesResult>('/api/auth/2fa/recovery-codes', data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: STATUS_KEY })
      toast.success(i18n.t('twofactor:confirm.regeneratedToast'))
    },
  })
}
