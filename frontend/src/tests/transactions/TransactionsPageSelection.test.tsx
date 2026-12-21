import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import TransactionsPage from '@/features/transactions/pages/TransactionsPage'
import { TransactionType } from '@/features/categories/types/category.types'
import { TransactionStatus, RecurrenceType, type GetTransactionsQuery } from '@/features/transactions/types/transaction.types'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

function makeTx(id: string, description: string) {
  return {
    id,
    amount:          10,
    type:            TransactionType.Income,
    date:            '2026-11-27T00:00:00Z',
    description,
    status:          TransactionStatus.Paid,
    isRecurring:     false,
    recurrenceType:  RecurrenceType.None,
    attachmentPath:  null,
    attachmentName:  null,
    tags:            [],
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

// Duas páginas de resultado: a tela mostra a página pedida no filtro
const pages: Record<number, ReturnType<typeof makeTx>[]> = {
  1: [makeTx('tx-1', 'BISTEK'), makeTx('tx-2', 'GIASSI')],
  2: [makeTx('tx-3', 'ANGELONI'), makeTx('tx-4', 'SDB')],
}

vi.mock('@/features/transactions/api/useTransactions', () => ({
  useTransactions: (filters: GetTransactionsQuery) => ({
    data: { items: pages[filters.page ?? 1], totalCount: 4, page: filters.page ?? 1, pageSize: 2, totalPages: 2 },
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
  useAccounts: () => ({ data: [] }),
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

const row = (name: string) => screen.getByRole('checkbox', { name: `Selecionar ${name}` })

describe('TransactionsPage — seleção em lote entre páginas', () => {
  beforeEach(() => vi.clearAllMocks())

  it('não mostra a barra de ações sem lançamentos marcados', () => {
    renderPage()

    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })

  it('mantém os marcados ao ir para a página seguinte e soma os de lá', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(row('BISTEK'))
    expect(screen.getByRole('toolbar')).toHaveTextContent('1 selecionada')

    await user.click(screen.getByRole('button', { name: 'Próximo' }))
    expect(screen.getByText('ANGELONI')).toBeInTheDocument()
    expect(screen.getByRole('toolbar')).toHaveTextContent('1 selecionada')
    expect(row('ANGELONI')).not.toBeChecked()

    await user.click(row('ANGELONI'))
    expect(screen.getByRole('toolbar')).toHaveTextContent('2 selecionadas')
  })

  it('mostra marcado, ao voltar, o que foi marcado antes na página', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(row('GIASSI'))

    await user.click(screen.getByRole('button', { name: 'Próximo' }))
    await user.click(screen.getByRole('button', { name: 'Anterior' }))

    expect(row('GIASSI')).toBeChecked()
    expect(row('BISTEK')).not.toBeChecked()
  })

  it('edita em lote os lançamentos marcados em páginas diferentes', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(row('BISTEK'))
    await user.click(screen.getByRole('button', { name: 'Próximo' }))
    await user.click(row('SDB'))

    await user.click(within(screen.getByRole('toolbar')).getByRole('button', { name: 'Editar' }))

    expect(await screen.findByRole('dialog', { name: /Editar 2 transações/ })).toBeInTheDocument()
  })

  it('apaga a seleção ao mudar um filtro, porque a lista passa a ser outra', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(row('BISTEK'))
    await user.click(screen.getByRole('button', { name: 'Próximo' }))
    await user.click(row('SDB'))
    expect(screen.getByRole('toolbar')).toHaveTextContent('2 selecionadas')

    await user.type(screen.getByPlaceholderText('Pesquisar...'), 'x')

    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })

  it('limpa a seleção pelo botão da barra, inclusive a de outras páginas', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(row('BISTEK'))
    await user.click(screen.getByRole('button', { name: 'Próximo' }))
    await user.click(row('SDB'))

    await user.click(screen.getByRole('button', { name: 'Limpar seleção' }))

    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })

  it('reserva espaço no pé da página enquanto a barra está aberta, para a paginação não ficar embaixo dela', async () => {
    const user = userEvent.setup()
    const { container } = renderPage()
    expect(container.firstElementChild).not.toHaveClass('pb-24')

    await user.click(row('BISTEK'))
    expect(container.firstElementChild).toHaveClass('pb-24')

    await user.click(screen.getByRole('button', { name: 'Limpar seleção' }))
    expect(container.firstElementChild).not.toHaveClass('pb-24')
  })
})
