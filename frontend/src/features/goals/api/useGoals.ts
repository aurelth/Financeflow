import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import api from '@/lib/axios'
import { getApiErrorMessage } from '@/lib/apiError'
import type {
  GoalsSummaryResultDto,
  GoalProgressResultDto,
  CreateGoalRequest,
  UpdateGoalRequest,
} from '../types/goal.types'
import type { PagedResult, Transaction } from '@/features/transactions/types/transaction.types'

export const useGoals = () =>
  useQuery({
    queryKey: ['goals'],
    queryFn:  () =>
      api.get<GoalsSummaryResultDto>('/api/goals').then(r => r.data),
    staleTime: 0,
  })

export const useGoalContributions = (categoryId: string | null) =>
  useQuery({
    queryKey: ['goal-contributions', categoryId],
    queryFn:  () =>
      api.get<PagedResult<Transaction>>(
        `/api/transactions?categoryId=${categoryId}&pageSize=50&page=1`
      ).then(r => r.data),
    enabled:   !!categoryId,
    staleTime: 0,
  })

export const useCreateGoal = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateGoalRequest) =>
      api.post<GoalProgressResultDto>('/api/goals', data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['goals'] })
      qc.invalidateQueries({ queryKey: ['categories'] })
      qc.invalidateQueries({ queryKey: ['categories', 'goals'] })
      toast.success(i18n.t('goals:toast.created'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('goals:toast.createError'))),
  })
}

export const useUpdateGoal = (id: string) => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateGoalRequest) =>
      api.put<GoalProgressResultDto>(`/api/goals/${id}`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['goals'] })
      qc.invalidateQueries({ queryKey: ['categories'] })
      qc.invalidateQueries({ queryKey: ['categories', 'goals'] })
      toast.success(i18n.t('goals:toast.updated'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('goals:toast.updateError'))),
  })
}

export const useDeleteGoal = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/api/goals/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['goals'] })
      qc.invalidateQueries({ queryKey: ['categories'] })
      qc.invalidateQueries({ queryKey: ['categories', 'goals'] })
      toast.success(i18n.t('goals:toast.removed'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('goals:toast.removeError'))),
  })
}