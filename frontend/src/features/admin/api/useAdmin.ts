import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import api from '@/lib/axios'
import { getApiErrorMessage } from '@/lib/apiError'
import { getTwoFactorErrorMessage } from '@/features/twofactor/lib/twoFactorError'
import type {
  AdminUserList,
  AdminCategory,
  AdminMetrics,
  CreateDefaultCategoryRequest,
  UpdateDefaultCategoryRequest,
} from '../types/admin.types'

// GET /api/admin/users
export function useAdminUsers(
  page     = 1,
  pageSize = 20,
  search?: string,
  isActive?: boolean
) {
  return useQuery({
    queryKey: ['admin', 'users', page, pageSize, search, isActive],
    queryFn:  async () => {
      const params = new URLSearchParams()
      params.set('page',     String(page))
      params.set('pageSize', String(pageSize))
      if (search   !== undefined) params.set('search',   search)
      if (isActive !== undefined) params.set('isActive', String(isActive))

      const { data } = await api.get<AdminUserList>(`/api/admin/users?${params}`)
      return data
    },
  })
}

// PATCH /api/admin/users/{id}/deactivate
export function useDeactivateUser() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => api.patch(`/api/admin/users/${id}/deactivate`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success(i18n.t('admin:toast.userDeactivated'))
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, i18n.t('admin:toast.userDeactivateError')))
    },
  })
}

// POST /api/admin/users/{id}/reset-two-factor
export function useResetUserTwoFactor() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => api.post(`/api/admin/users/${id}/reset-two-factor`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success(i18n.t('admin:toast.twoFactorReset'))
    },
    onError: (err: unknown) => {
      toast.error(getTwoFactorErrorMessage(err, i18n.t('admin:toast.twoFactorResetError')))
    },
  })
}

// PATCH /api/admin/users/{id}/reactivate
export function useReactivateUser() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => api.patch(`/api/admin/users/${id}/reactivate`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success(i18n.t('admin:toast.userReactivated'))
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, i18n.t('admin:toast.userReactivateError')))
    },
  })
}

// PATCH /api/admin/users/{id}/promote
export function usePromoteUser() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => api.patch(`/api/admin/users/${id}/promote`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success(i18n.t('admin:toast.userPromoted'))
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, i18n.t('admin:toast.userPromoteError')))
    },
  })
}

// PATCH /api/admin/users/{id}/demote
export function useDemoteUser() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => api.patch(`/api/admin/users/${id}/demote`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success(i18n.t('admin:toast.userDemoted'))
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, i18n.t('admin:toast.userDemoteError')))
    },
  })
}

// GET /api/admin/categories
export function useAdminCategories() {
  return useQuery({
    queryKey: ['admin', 'categories'],
    queryFn:  async () => {
      const { data } = await api.get<AdminCategory[]>('/api/admin/categories')
      return data
    },
  })
}

// POST /api/admin/categories
export function useCreateDefaultCategory() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (body: CreateDefaultCategoryRequest) =>
      api.post<AdminCategory>('/api/admin/categories', body).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] })
      qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success(i18n.t('admin:toast.categoryCreated'))
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, i18n.t('admin:toast.categoryCreateError')))
    },
  })
}

// PUT /api/admin/categories/{id}
export function useUpdateDefaultCategory() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...body }: UpdateDefaultCategoryRequest & { id: string }) =>
      api.put<AdminCategory>(`/api/admin/categories/${id}`, body).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] })
      qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success(i18n.t('admin:toast.categoryUpdated'))
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, i18n.t('admin:toast.categoryUpdateError')))
    },
  })
}

// DELETE /api/admin/categories/{id}
export function useDeleteDefaultCategory() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/categories/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] })
      qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success(i18n.t('admin:toast.categoryDeleted'))
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, i18n.t('admin:toast.categoryDeleteError')))
    },
  })
}

// GET /api/admin/metrics
export function useAdminMetrics() {
  return useQuery({
    queryKey: ['admin', 'metrics'],
    queryFn:  async () => {
      const { data } = await api.get<AdminMetrics>('/api/admin/metrics')
      return data
    },
  })
}