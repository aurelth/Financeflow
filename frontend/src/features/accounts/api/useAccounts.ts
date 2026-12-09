import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '@/lib/axios'
import { getApiErrorMessage } from '@/lib/apiError'
import i18n from '@/lib/i18n'
import type {
  Account,
  AccountReconciliation,
  CreateAccountRequest,
  SetOpeningBalanceRequest,
  UpdateAccountRequest,
} from '../types/account.types'

// Lista as contas do utilizador. Com includeArchived=false (padrão) só vêm as ativas.
export const useAccounts = (includeArchived = false) =>
  useQuery({
    queryKey: ['accounts', { includeArchived }],
    queryFn:  () =>
      api.get<Account[]>('/api/accounts', { params: { includeArchived } })
        .then(r => r.data),
    staleTime: 60 * 1000,
  })

// Conciliação de todas as contas ativas com o último extrato confirmado de cada uma.
// A chave começa com 'accounts', então qualquer invalidação de contas também a atualiza.
export const useAccountsReconciliation = () =>
  useQuery({
    queryKey: ['accounts', 'reconciliation'],
    queryFn:  () =>
      api.get<AccountReconciliation[]>('/api/accounts/reconciliation').then(r => r.data),
    staleTime: 60 * 1000,
  })

// Lançamentos e dashboard dependem do saldo das contas, por isso também são invalidados
function invalidateAccountDependents(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['accounts'] })
  qc.invalidateQueries({ queryKey: ['transactions'] })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
}

export const useCreateAccount = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateAccountRequest) =>
      api.post<Account>('/api/accounts', data).then(r => r.data),
    onSuccess: () => invalidateAccountDependents(qc),
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('accounts:toast.createError'))),
  })
}

export const useUpdateAccount = (id: string) => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateAccountRequest) =>
      api.put<Account>(`/api/accounts/${id}`, data).then(r => r.data),
    onSuccess: () => invalidateAccountDependents(qc),
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('accounts:toast.updateError'))),
  })
}

// Define o saldo inicial e a data de uma conta (ajuste pela conciliação, sugestão da importação e desfazer).
// A prévia da importação depende dele (a sugestão some quando o saldo inicial deixa de ser zero).
export const useSetOpeningBalance = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: ({ accountId, initialBalance, initialBalanceDate }: SetOpeningBalanceRequest) =>
      api.put<Account>(`/api/accounts/${accountId}/opening-balance`, { initialBalance, initialBalanceDate })
        .then(r => r.data),
    onSuccess: () => {
      invalidateAccountDependents(qc)
      qc.invalidateQueries({ queryKey: ['imports'] })
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('accounts:toast.openingError'))),
  })
}

// DELETE arquiva a conta (preserva o histórico)
export const useArchiveAccount = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/accounts/${id}`),
    onSuccess: () => invalidateAccountDependents(qc),
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('accounts:toast.archiveError'))),
  })
}

// Reativa uma conta arquivada reaproveitando o PUT com isArchived=false
export const useRestoreAccount = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (account: Account) =>
      api.put<Account>(`/api/accounts/${account.id}`, {
        name:               account.name,
        type:               account.type,
        bankName:           account.bankName,
        initialBalance:     account.initialBalance,
        initialBalanceDate: account.initialBalanceDate,
        currency:           account.currency,
        color:              account.color,
        icon:               account.icon,
        isArchived:         false,
      } satisfies UpdateAccountRequest).then(r => r.data),
    onSuccess: () => invalidateAccountDependents(qc),
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, i18n.t('accounts:toast.restoreError'))),
  })
}
