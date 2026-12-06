import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import api from '@/lib/axios'
import { getApiErrorMessage } from '@/lib/apiError'
import type {
  Budget,
  BudgetSummary,
  CreateBudgetRequest,
  UpdateBudgetRequest,
  GetBudgetsQuery,
} from '../types/budget.types'

// Queries

export const useBudgets = (filters: GetBudgetsQuery) =>
  useQuery({
    queryKey: ['budgets', filters],
    queryFn:  () =>
      api.get<Budget[]>('/api/budgets', {
        params: filters,
      }).then(r => r.data),
    staleTime: 0,
  })

export const useBudgetSummary = (filters: GetBudgetsQuery) =>
  useQuery({
    queryKey: ['budgets', 'summary', filters],
    queryFn:  () =>
      api.get<BudgetSummary[]>('/api/budgets/summary', {
        params: filters,
      }).then(r => r.data),
    staleTime: 0,
  })

// Mutations

export const useCreateBudget = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateBudgetRequest) =>
      api.post<Budget>('/api/budgets', data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['budgets'] })
      toast.success(i18n.t('budgets:toast.created'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('budgets:toast.createError'))),
  })
}

export const useUpdateBudget = (id: string) => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateBudgetRequest) =>
      api.put<Budget>(`/api/budgets/${id}`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['budgets'] })
      toast.success(i18n.t('budgets:toast.updated'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('budgets:toast.updateError'))),
  })
}

export const useDeleteBudget = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/api/budgets/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['budgets'] })
      toast.success(i18n.t('budgets:toast.removed'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('budgets:toast.removeError'))),
  })
}