import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import api from '@/lib/axios'
import { getApiErrorMessage } from '@/lib/apiError'
import { useAuthStore } from '@/store/authStore'
import type {
  NotificationPreferences,
  UpdateNotificationPreferencesRequest,
  DeleteAccountRequest,
} from '../types/settings.types'

// GET /api/settings/notifications
export function useNotificationPreferences() {
  return useQuery({
    queryKey: ['settings', 'notifications'],
    queryFn: async () => {
      const { data } = await api.get<NotificationPreferences>(
        '/api/settings/notifications'
      )
      return data
    },
  })
}

// PUT /api/settings/notifications
export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (body: UpdateNotificationPreferencesRequest) => {
      await api.put('/api/settings/notifications', body)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings', 'notifications'] })
      toast.success(i18n.t('settings:toast.prefsUpdated'))
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, i18n.t('settings:toast.prefsError')))
    },
  })
}

// POST /api/settings/logout-all
export function useLogoutAll() {
  const logout = useAuthStore(s => s.logout)

  return useMutation({
    mutationFn: async () => {
      await api.post('/api/settings/logout-all')
    },
    onSuccess: () => {
      toast.success(i18n.t('settings:toast.loggedOutAll'))
      logout()
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, i18n.t('settings:toast.logoutAllError')))
    },
  })
}

// DELETE /api/settings/account
export function useDeleteAccount() {
  const logout = useAuthStore(s => s.logout)

  return useMutation({
    mutationFn: async (body: DeleteAccountRequest) => {
      await api.delete('/api/settings/account', { data: body })
    },
    onSuccess: () => {
      toast.success(i18n.t('settings:toast.accountDeleted'))
      logout()
    },    
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, i18n.t('settings:toast.accountDeleteError')))
    },
  })
}