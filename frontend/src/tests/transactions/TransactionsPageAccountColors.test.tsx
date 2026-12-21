import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import TransactionsPage from '@/features/transactions/pages/TransactionsPage'
import { TransactionType } from '@/features/categories/types/category.types'
import { TransactionStatus, RecurrenceType } from '@/features/transactions/types/transaction.types'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

function makeTx(id: string, description: string, accountId: string, accountName: string) {
  return {
    id,
    amount:          10,
    type:            TransactionType.Expense,
    date:            '2026-11-27T00:00:00Z',
    description,
    status:          TransactionStatus.Paid,
    isRecurring:     false,
    recurrenceType:  RecurrenceType.None,
    attachmentPath:  null,
    attachmentName:  null,
    tags:            [],
    accountId,
    accountName,
    categoryId:      'cat-1',
    categoryName:    'Outros',
    categoryIcon:    'ellipsis',
    categoryColor:   '#6b7280',
    subcategoryId:   null,
    subcategoryName: null,
    createdAt:       '2026-11-27T00:00:00Z',
    updatedAt:       null,
  }
}

const mockAccounts = vi.hoisted(() => ({
  list: [] as { id: string; name: string; color: string | null }[],
}))

vi.mock('@/features/transactions/api/useTransactions', () => ({
  useTransactions: () => ({
    data: {
      items: [
        makeTx('tx-1', 'BISTEK', 'acc-nu', 'Nubank'),
        makeTx('tx-2', 'MENSALIDADE', 'acc-pb', 'PagBank'),
        makeTx('tx-3', 'FARMÁCIA', 'acc-old', 'Conta antiga'),
      ],
      totalCount: 3, page: 1, pageSize: 20, totalPages: 1,
    },
    isLoading: false,
  }),
  useCreateTransaction:       () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateTransaction:       () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteTransaction:       () => ({ mutate: vi.fn(), isPending: false }),
  useUploadAttachment:        () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveAttachment:        () => ({ mutate: vi.fn(), isPending: false }),
  useBatchUpdateTransactions: () => ({ mutate: vi.fn(), isPending: false }),
  useBatchDeleteTransactions: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('@/features/accounts/api/useAccounts', () => ({
  useAccounts: () => ({ data: mockAccounts.list }),
}))

vi.mock('@/features/categories/api/useCategories', () => ({
  useCategories:     () => ({ data: [], isLoading: false }),
  useGoalCategories: () => ({ data: [], isLoading: false }),
}))

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TransactionsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const chipOf = (name: string) =>
  screen.getAllByTestId('account-chip').find(chip => chip.textContent === name)!

describe('TransactionsPage — etiqueta colorida da conta', () => {
  it('pinta cada conta com a cor cadastrada nela', () => {
    mockAccounts.list = [
      { id: 'acc-nu', name: 'Nubank', color: '#8b5cf6' },
      { id: 'acc-pb', name: 'PagBank', color: '#10b981' },
    ]
    renderPage()

    expect(chipOf('Nubank').firstElementChild).toHaveStyle({ background: '#8b5cf6' })
    expect(chipOf('PagBank').firstElementChild).toHaveStyle({ background: '#10b981' })
  })

  it('usa a cor da marca na conta que não está na lista (arquivada) ou sem cor', () => {
    mockAccounts.list = [
      { id: 'acc-nu', name: 'Nubank', color: null },
      { id: 'acc-pb', name: 'PagBank', color: '#10b981' },
    ]
    renderPage()

    expect(chipOf('Nubank').innerHTML).toContain('var(--ff-brand)')
    expect(chipOf('Conta antiga').innerHTML).toContain('var(--ff-brand)')
  })

  it('não mostra a etiqueta quando o usuário tem uma conta só', () => {
    mockAccounts.list = [{ id: 'acc-nu', name: 'Nubank', color: '#8b5cf6' }]
    renderPage()

    expect(screen.queryByTestId('account-chip')).not.toBeInTheDocument()
  })
})
