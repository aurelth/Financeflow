import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '@/lib/axios'
import { getApiErrorMessage } from '@/lib/apiError'
import i18n from '@/lib/i18n'
import type { CancelInstallmentsResult, InstallmentPlan } from '../types/installment.types'
import type {
  Transaction,
  PagedResult,
  CreateTransactionRequest,
  UpdateTransactionRequest,
  GetTransactionsQuery,
  BatchUpdateTransactionsRequest,
  BatchTransactionResult,
} from '../types/transaction.types'
import { reportBatchResult } from '../lib/batchResult'

// Queries

export const useTransactions = (filters: GetTransactionsQuery = {}) =>
  useQuery({
    queryKey: ['transactions', filters],
    queryFn:  () =>
      api.get<PagedResult<Transaction>>('/api/transactions', {
        params: filters,
      }).then(r => r.data),
    staleTime: 0,
  })

export const useTransaction = (id: string) =>
  useQuery({
    queryKey: ['transactions', id],
    queryFn:  () =>
      api.get<Transaction>(`/api/transactions/${id}`).then(r => r.data),
    enabled:  !!id,
    staleTime: 1 * 60 * 1000,
  })

// Mutations

export const useCreateTransaction = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: ({ data, attachment }: {
      data:       CreateTransactionRequest
      attachment?: File
    }) => {
      const formData = new FormData()

      formData.append('amount',         String(data.amount))
      formData.append('type',           String(data.type))
      formData.append('date',           data.date)
      formData.append('description',    data.description)
      formData.append('status',         String(data.status))
      formData.append('isRecurring',    String(data.isRecurring))
      formData.append('recurrenceType', String(data.recurrenceType))
      formData.append('categoryId',     data.categoryId)

      if (data.subcategoryId)
        formData.append('subcategoryId', data.subcategoryId)

      if (data.accountId)
        formData.append('accountId', data.accountId)

      if (data.transferDirection)
        formData.append('transferDirection', data.transferDirection)

      if (data.installmentCount)
        formData.append('installmentCount', String(data.installmentCount))

      data.tags.forEach(tag => formData.append('tags', tag))

      if (attachment)
        formData.append('attachment', attachment)

      return api.post<Transaction>('/api/transactions', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }).then(r => r.data)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      // O saldo da conta e a conciliação com o extrato mudam a cada lançamento
      qc.invalidateQueries({ queryKey: ['accounts'] })
      // Parcelas futuras entram no orçamento dos meses em que vencem
      qc.invalidateQueries({ queryKey: ['budgets'] })
      toast.success(i18n.t('transactions:toast.created'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('transactions:toast.createError'))),
  })
}

export const useUpdateTransaction = (id: string) => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateTransactionRequest) =>
      api.put<Transaction>(`/api/transactions/${id}`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      // O saldo da conta e a conciliação com o extrato mudam a cada lançamento
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['budgets'] })
      toast.success(i18n.t('transactions:toast.updated'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('transactions:toast.updateError'))),
  })
}

// Aceita objeto com id e deleteFuture
export const useDeleteTransaction = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: ({ id, deleteFuture }: { id: string; deleteFuture: boolean }) =>
      api.delete(`/api/transactions/${id}`, {
        params: { deleteFuture },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      // O saldo da conta e a conciliação com o extrato mudam a cada lançamento
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['budgets'] })
      toast.success(i18n.t('transactions:toast.removed'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('transactions:toast.removeError'))),
  })
}

// Operações em lote

// Mexe em saldo, dashboard, orçamentos e conciliação: invalida o mesmo que as mutações individuais
function invalidateAfterBatch(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['transactions'] })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
  qc.invalidateQueries({ queryKey: ['accounts'] })
  qc.invalidateQueries({ queryKey: ['budgets'] })
}

// Aplica categoria, conta e/ou status a vários lançamentos de uma vez
export const useBatchUpdateTransactions = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: BatchUpdateTransactionsRequest) =>
      api.patch<BatchTransactionResult>('/api/transactions/batch', data).then(r => r.data),
    onSuccess: result => {
      invalidateAfterBatch(qc)
      reportBatchResult(result, 'update')
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('transactions:toast.batchUpdateError'))),
  })
}

// Remove (soft delete) só os lançamentos selecionados, nunca o restante de uma série
export const useBatchDeleteTransactions = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (ids: string[]) =>
      api.post<BatchTransactionResult>('/api/transactions/batch/delete', { ids }).then(r => r.data),
    onSuccess: result => {
      invalidateAfterBatch(qc)
      reportBatchResult(result, 'delete')
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('transactions:toast.batchDeleteError'))),
  })
}

// Compras parceladas

export const useInstallmentPlan = (groupId: string | null) =>
  useQuery({
    queryKey: ['transactions', 'installments', groupId],
    queryFn:  () =>
      api.get<InstallmentPlan>(`/api/transactions/installments/${groupId}`).then(r => r.data),
    enabled:  !!groupId,
    staleTime: 0,
  })

// Cancela as parcelas ainda não pagas; as pagas ficam no histórico
export const useCancelInstallments = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (groupId: string) =>
      api.delete<CancelInstallmentsResult>(`/api/transactions/installments/${groupId}`).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['budgets'] })
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('transactions:toast.cancelPurchaseError'))),
  })
}

export const useUploadAttachment = (id: string) => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      return api.post<Transaction>(
        `/api/transactions/${id}/attachment`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      ).then(r => r.data)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] })
      toast.success(i18n.t('transactions:toast.attachmentSent'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('transactions:toast.attachmentError'))),
  })
}

export const useRemoveAttachment = (id: string) => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: () =>
      api.delete(`/api/transactions/${id}/attachment`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] })
      toast.success(i18n.t('transactions:toast.receiptRemoved'))
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('transactions:toast.receiptRemoveError'))),
  })
}

export const getAttachmentUrl = (transactionId: string): string =>
  `${import.meta.env.VITE_API_URL}/api/transactions/${transactionId}/attachment`