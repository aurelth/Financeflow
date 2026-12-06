import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import api from '@/lib/axios'
import { getApiErrorMessage } from '@/lib/apiError'
import type {
  Category,
  Subcategory,
  CreateCategoryRequest,
  UpdateCategoryRequest,
  CreateSubcategoryRequest,
  UpdateSubcategoryRequest,
} from '../types/category.types'
import { TransactionType } from '../types/category.types'

// Normaliza o type da categoria — API retorna string, frontend usa enum numérico
const normalizeCategory = (c: Category): Category => ({
  ...c,
  type: typeof c.type === 'string'
    ? TransactionType[c.type as keyof typeof TransactionType]
    : c.type,
})

// Queries

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn:  () => api.get<Category[]>('/api/categories')
      .then(r => r.data.map(normalizeCategory)),
    staleTime: 5 * 60 * 1000,
  })

export const useCategory = (id: string) =>
  useQuery({
    queryKey: ['categories', id],
    queryFn:  () => api.get<Category>(`/api/categories/${id}`)
      .then(r => normalizeCategory(r.data)),
    enabled:  !!id,
    staleTime: 5 * 60 * 1000,
  })

export const useSubcategories = (categoryId: string) =>
  useQuery({
    queryKey: ['categories', categoryId, 'subcategories'],
    queryFn:  () =>
      api.get<Subcategory[]>(`/api/categories/${categoryId}/subcategories`)
        .then(r => r.data),
    enabled:  !!categoryId,
    staleTime: 5 * 60 * 1000,
  })

// Mutations — Categorias

export const useCreateCategory = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateCategoryRequest) =>
      api.post<Category>('/api/categories', data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success(i18n.t('categories:toast.created'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('categories:toast.createError'))),
  })
}

export const useUpdateCategory = (id: string) => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateCategoryRequest) =>
      api.put<Category>(`/api/categories/${id}`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success(i18n.t('categories:toast.updated'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('categories:toast.updateError'))),
  })
}

export const useDeleteCategory = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/api/categories/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success(i18n.t('categories:toast.removed'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('categories:toast.removeError'))),
  })
}

// Mutations — Subcategorias

export const useCreateSubcategory = (categoryId: string) => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateSubcategoryRequest) =>
      api.post<Subcategory>(
        `/api/categories/${categoryId}/subcategories`, data
      ).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success(i18n.t('categories:toast.subCreated'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('categories:toast.subCreateError'))),
  })
}

export const useUpdateSubcategory = (categoryId: string, subcategoryId: string) => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateSubcategoryRequest) =>
      api.put<Subcategory>(
        `/api/categories/${categoryId}/subcategories/${subcategoryId}`, data
      ).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success(i18n.t('categories:toast.subUpdated'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('categories:toast.subUpdateError'))),
  })
}

export const useDeleteSubcategory = (categoryId: string) => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (subcategoryId: string) =>
      api.delete(`/api/categories/${categoryId}/subcategories/${subcategoryId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success(i18n.t('categories:toast.subRemoved'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('categories:toast.subRemoveError'))),
  })
}

export const useGoalCategories = () =>
  useQuery({
    queryKey: ['categories', 'goals'],
    queryFn:  () => api.get<Category[]>('/api/categories/goals')
      .then(r => r.data.map(normalizeCategory)),
    staleTime: 5 * 60 * 1000,
  })