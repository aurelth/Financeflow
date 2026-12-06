import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import api from '@/lib/axios'
import { getApiErrorMessage } from '@/lib/apiError'
import { useAuthStore } from '@/store/authStore'
import i18n from '@/lib/i18n'
import type {
  AuthResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  UpdateProfileRequest,
  UserProfile,
} from '../types/auth.types'

// Na autenticação o `title` do ProblemDetails também é uma mensagem válida (ex.: credenciais inválidas)
const getApiError = (err: unknown, fallback: string): string => {
  const title = (err as { response?: { data?: { title?: string } } } | null | undefined)?.response?.data?.title
  return getApiErrorMessage(err, title ?? fallback)
}

// Register
export const useRegister = () => {
  const navigate = useNavigate()

  return useMutation({
    mutationFn: (data: RegisterRequest) =>
      api.post<UserProfile>('/api/auth/register', data).then(r => r.data),
    onSuccess: () => {
      toast.success(i18n.t('auth:toast.registered'))
      navigate('/login')
    },
    onError: (err: unknown) => {
      toast.error(getApiError(err, i18n.t('auth:toast.registerError')))
    },
  })
}

// Login
export const useLogin = () => {
  const { setUser } = useAuthStore()
  const navigate    = useNavigate()

  return useMutation({
    mutationFn: (data: LoginRequest) =>
      api.post<AuthResponse>('/api/auth/login', data).then(r => r.data),
    onSuccess: data => {
      setUser(data.user, data.accessToken)
      if (data.user.language) {
        i18n.changeLanguage(data.user.language)
        localStorage.setItem('ff_language', data.user.language)
      }
      toast.success(i18n.t('auth:toast.welcome', { name: data.user.name, lng: data.user.language }))
      navigate('/dashboard')
    },
    onError: (err: unknown) => {
      toast.error(getApiError(err, i18n.t('auth:toast.loginError')))
    },
  })
}

// Logout
export const useLogout = () => {
  const { logout } = useAuthStore()
  const navigate   = useNavigate()
  const qc         = useQueryClient()

  return useMutation({
    mutationFn: () => api.post('/api/auth/logout'),
    onSettled: () => {
      logout()
      qc.clear()
      navigate('/login')
    },
  })
}

// Get Profile
export const useUserProfile = () => {
  const { isAuthenticated } = useAuthStore()

  return useQuery({
    queryKey:  ['user', 'profile'],
    queryFn:   () => api.get<UserProfile>('/api/users/profile').then(r => r.data),
    enabled:   isAuthenticated,
    staleTime: 5 * 60 * 1000,
  })
}

// Update Profile
export const useUpdateProfile = () => {
  const { updateUser } = useAuthStore()
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateProfileRequest) =>
      api.put<UserProfile>('/api/users/profile', data).then(r => r.data),
    onSuccess: data => {
      updateUser(data)
      if (data.language) {
        i18n.changeLanguage(data.language)
        localStorage.setItem('ff_language', data.language)
      }
      qc.invalidateQueries({ queryKey: ['user', 'profile'] })
      toast.success(i18n.t('auth:toast.profileUpdated'))
    },
    onError: (err: unknown) => {
      toast.error(getApiError(err, i18n.t('auth:toast.profileError')))
    },
  })
}

// Change Password
export const useChangePassword = () =>
  useMutation({
    mutationFn: (data: ChangePasswordRequest) =>
      api.patch('/api/users/change-password', data),
    onSuccess: () => {
      toast.success(i18n.t('auth:toast.passwordChanged'))
    },
    onError: (err: unknown) => {
      toast.error(getApiError(err, i18n.t('auth:toast.passwordError')))
    },
  })

// Forgot Password
export const useForgotPassword = () =>
  useMutation({
    mutationFn: (data: ForgotPasswordRequest) =>
      api.post('/api/auth/forgot-password', data),
    onSuccess: () => {
      toast.success(i18n.t('auth:toast.forgotSent'))
    },
    onError: (err: unknown) => {
      toast.error(getApiError(err, i18n.t('auth:toast.forgotError')))
    },
  })

// Reset Password
export const useResetPassword = () => {
  const navigate = useNavigate()

  return useMutation({
    mutationFn: (data: ResetPasswordRequest) =>
      api.post('/api/auth/reset-password', data),
    onSuccess: () => {
      toast.success(i18n.t('auth:toast.resetDone'))
      navigate('/login')
    },
    onError: (err: unknown) => {
      toast.error(getApiError(err, i18n.t('auth:toast.resetError')))
    },
  })
}

// Upload Avatar
export const useUploadAvatar = () => {
  const { updateUser } = useAuthStore()
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      return api.post<{ avatarUrl: string }>('/api/profile/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }).then(r => r.data)
    },
    onSuccess: async () => {
      // Busca o perfil atualizado e sincroniza o store
      const profile = await api.get<UserProfile>('/api/users/profile').then(r => r.data)
      updateUser(profile)
      qc.invalidateQueries({ queryKey: ['user', 'profile'] })
      toast.success(i18n.t('auth:toast.avatarUpdated'))
    },
    onError: (err: unknown) => {
      toast.error(getApiError(err, i18n.t('auth:toast.avatarUpdateError')))
    },
  })
}

// Delete Avatar
export const useDeleteAvatar = () => {
  const { updateUser } = useAuthStore()
  const qc = useQueryClient()

  return useMutation({
    mutationFn: () => api.delete('/api/profile/avatar'),
    onSuccess: async () => {
      // Busca o perfil atualizado e sincroniza o store
      const profile = await api.get<UserProfile>('/api/users/profile').then(r => r.data)
      updateUser(profile)
      qc.invalidateQueries({ queryKey: ['user', 'profile'] })
      toast.success(i18n.t('auth:toast.avatarRemoved'))
    },
    onError: (err: unknown) => {
      toast.error(getApiError(err, i18n.t('auth:toast.avatarRemoveError')))
    },
  })
}