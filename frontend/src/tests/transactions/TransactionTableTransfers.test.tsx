import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import TransactionTable from '@/features/transactions/components/TransactionTable'
import { TransactionType } from '@/features/categories/types/category.types'
import { TransactionStatus, RecurrenceType, type Transaction } from '@/features/transactions/types/transaction.types'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

const base: Transaction = {
  id: 'tx-1',
  amount: 1000,
  type: TransactionType.Transfer,
  date: '2026-02-12T00:00:00Z',
  description: 'PIX ENVIADO',
  status: TransactionStatus.Paid,
  isRecurring: false,
  recurrenceType: RecurrenceType.None,
  recurrenceGroupId: null,
  attachmentPath: null,
  attachmentName: null,
  tags: [],
  accountId: 'acc-a',
  accountName: 'Conta A',
  categoryId: 'cat-transfer',
  categoryName: 'Transferência',
  categoryIcon: '↔',
  categoryColor: 'var(--ff-transfer)',
  subcategoryId: null,
  subcategoryName: null,
  createdAt: '2026-02-12T00:00:00Z',
  updatedAt: null,
}

const renderTable = (transactions: Transaction[], onUnlink?: (tx: Transaction) => void) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TransactionTable transactions={transactions} onEdit={vi.fn()} onDelete={vi.fn()} onUnlink={onUnlink} />
    </QueryClientProvider>,
  )

describe('TransactionTable — transferências entre contas', () => {
  it('deve mostrar "para <conta>" na saída pareada', () => {
    renderTable([{
      ...base,
      transferDirection: 'Out',
      transferLinkId: 'link-1',
      counterpartAccountName: 'Conta B',
    }])

    expect(screen.getByText('para Conta B')).toBeInTheDocument()
  })

  it('deve mostrar "de <conta>" na entrada pareada', () => {
    renderTable([{
      ...base,
      transferDirection: 'In',
      transferLinkId: 'link-1',
      counterpartAccountName: 'Conta A',
    }])

    expect(screen.getByText('de Conta A')).toBeInTheDocument()
  })

  it('deve indicar "sem par" na transferência ainda não pareada', () => {
    renderTable([{ ...base, transferDirection: 'Out', transferLinkId: null }])

    expect(screen.getByText('sem par')).toBeInTheDocument()
  })

  describe('etiqueta "sem par"', () => {
    const paid: Transaction = {
      ...base,
      id: 'tx-paid',
      type: TransactionType.Expense,
      description: 'MERCADO',
      categoryName: 'Alimentação',
      categoryIcon: 'utensils',
      categoryColor: '#f97316',
    }

    it('deve ter o desenho das etiquetas de status (arredondada, como "Pago")', () => {
      renderTable([{ ...base, transferDirection: 'Out', transferLinkId: null }, paid])

      const unpaired = screen.getByTestId('unpaired-pill')
      const status = screen.getByText('Pago')
      for (const cls of ['text-xs', 'px-2', 'py-0.5', 'rounded-full', 'font-medium']) {
        expect(unpaired).toHaveClass(cls)
        expect(status).toHaveClass(cls)
      }
    })

    it('deve manter a cor âmbar (pendente) com fundo e borda na mesma proporção das outras etiquetas', () => {
      renderTable([{ ...base, transferDirection: 'Out', transferLinkId: null }])

      const style = screen.getByTestId('unpaired-pill').getAttribute('style') ?? ''
      expect(style).toContain('var(--ff-pending)')
      expect(style).toContain('color-mix(in srgb, var(--ff-pending) 10%, transparent)')
      expect(style).toContain('1px solid color-mix(in srgb, var(--ff-pending) 20%, transparent)')
    })

    it('não deve quebrar a etiqueta em duas linhas', () => {
      renderTable([{ ...base, transferDirection: 'Out', transferLinkId: null }])

      expect(screen.getByTestId('unpaired-pill')).toHaveClass('whitespace-nowrap')
    })

    it('não deve virar etiqueta quando a transferência tem par (continua texto "para <conta>")', () => {
      renderTable([{ ...base, transferDirection: 'Out', transferLinkId: 'link-1', counterpartAccountName: 'Conta B' }])

      expect(screen.queryByTestId('unpaired-pill')).not.toBeInTheDocument()
      expect(screen.getByText('para Conta B')).not.toHaveClass('rounded-full')
    })

    it('deve manter a etiqueta "Transferência" da coluna de status com o mesmo desenho de antes', () => {
      renderTable([{ ...base, transferDirection: 'Out', transferLinkId: null }])

      const statusPill = screen.getAllByText('Transferência').find(el => el.classList.contains('rounded-full'))
      expect(statusPill).toBeDefined()
      const style = statusPill!.getAttribute('style') ?? ''
      expect(style).toContain('color-mix(in srgb, var(--ff-transfer) 10%, transparent)')
      expect(style).toContain('1px solid color-mix(in srgb, var(--ff-transfer) 20%, transparent)')
    })
  })

  it('não deve indicar par em transferência antiga, sem sentido definido', () => {
    renderTable([{ ...base, transferDirection: null }])

    expect(screen.queryByText('sem par')).not.toBeInTheDocument()
  })

  it('deve oferecer "Desfazer vínculo" só nas transferências pareadas', async () => {
    const onUnlink = vi.fn()
    const linked = { ...base, id: 'tx-linked', transferDirection: 'Out' as const, transferLinkId: 'link-1', counterpartAccountName: 'Conta B' }
    const unlinked = { ...base, id: 'tx-open', description: 'TED SOLTA', transferDirection: 'Out' as const, transferLinkId: null }

    renderTable([linked, unlinked], onUnlink)

    const buttons = screen.getAllByRole('button', { name: /Desfazer vínculo/ })
    expect(buttons).toHaveLength(1)

    await userEvent.setup().click(buttons[0])
    expect(onUnlink).toHaveBeenCalledWith(linked)
  })

  it('não deve mostrar o botão quando a página não trata o desfazer', () => {
    renderTable([{ ...base, transferDirection: 'Out', transferLinkId: 'link-1' }])

    expect(screen.queryByRole('button', { name: /Desfazer vínculo/ })).not.toBeInTheDocument()
  })
})
