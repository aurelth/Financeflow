import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import OpeningBalanceSuggestion from '@/features/imports/components/OpeningBalanceSuggestion'
import type { OpeningBalanceSuggestionDto } from '@/features/imports/types/imports.types'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

const mockMutateAsync = vi.fn()
let mockPending = false

vi.mock('@/features/accounts/api/useAccounts', () => ({
  useSetOpeningBalance: () => ({ mutateAsync: mockMutateAsync, isPending: mockPending }),
}))

// O caso do Itaú: saldo final 2.882,59, lançamentos do arquivo somam -814,80, logo 3.697,39 antes do primeiro
const suggestion: OpeningBalanceSuggestionDto = {
  amount:                    3697.39,
  date:                      '2026-09-30T00:00:00',
  statementBalance:          2882.59,
  statementDate:             '2026-10-30T00:00:00',
  transactionsTotal:         -814.8,
  currentInitialBalanceDate: '2026-10-01T00:00:00',
}

const renderBanner = (props: { suggestion?: OpeningBalanceSuggestionDto | null } = { suggestion }) =>
  render(<OpeningBalanceSuggestion accountId="acc-itau" accountName="Itaú" {...props} />)

const accept = () => screen.getByRole('button', { name: 'Usar como saldo inicial' })

describe('OpeningBalanceSuggestion', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPending = false
    mockMutateAsync.mockResolvedValue({})
  })

  describe('sugestão', () => {
    it('deve explicar o saldo inicial atual e o que o extrato mostra', () => {
      renderBanner()

      const region = screen.getByRole('region', { name: 'Saldo inicial sugerido' })
      expect(region).toHaveTextContent('Definir o saldo inicial da conta')
      expect(region).toHaveTextContent(
        /O saldo inicial da conta Itaú está em R\$\s?0,00\. Pelo extrato, a conta tinha R\$\s?3\.697,39 em 30\/09\/2026, antes do primeiro lançamento do arquivo\./,
      )
    })

    it('deve mostrar a conta: saldo final, soma dos lançamentos e saldo antes do primeiro', () => {
      renderBanner()

      const region = screen.getByTestId('opening-balance-suggestion')
      expect(region).toHaveTextContent(/Saldo final do extrato\s*R\$\s?2\.882,59/)
      expect(region).toHaveTextContent(/Soma dos lançamentos do arquivo\s*-R\$\s?814,80/)
      expect(region).toHaveTextContent(/Saldo antes do 1º lançamento \(final − soma\)\s*R\$\s?3\.697,39/)
    })

    it('não deve aparecer sem sugestão', () => {
      renderBanner({ suggestion: null })

      expect(screen.queryByTestId('opening-balance-suggestion')).not.toBeInTheDocument()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('deve aparecer quando a sugestão chega depois da primeira renderização', () => {
      const { rerender } = renderBanner({ suggestion: null })
      expect(screen.queryByTestId('opening-balance-suggestion')).not.toBeInTheDocument()

      rerender(<OpeningBalanceSuggestion accountId="acc-itau" accountName="Itaú" suggestion={suggestion} />)

      expect(screen.getByTestId('opening-balance-suggestion')).toBeInTheDocument()
    })
  })

  describe('usar como saldo inicial', () => {
    it('deve definir o saldo sugerido com a data do dia anterior ao primeiro lançamento', async () => {
      renderBanner()

      await userEvent.setup().click(accept())

      expect(mockMutateAsync).toHaveBeenCalledWith({
        accountId:          'acc-itau',
        initialBalance:     3697.39,
        initialBalanceDate: '2026-09-30T00:00:00',
      })
    })

    it('deve mostrar o saldo definido e que a conta fecha com o extrato', async () => {
      renderBanner()

      await userEvent.setup().click(accept())

      const applied = await screen.findByTestId('opening-balance-applied')
      expect(applied).toHaveAttribute('role', 'status')
      expect(applied).toHaveTextContent(/Saldo inicial definido: R\$\s?3\.697,39, válido desde 30\/09\/2026/)
      expect(applied).toHaveTextContent(/Ao confirmar a importação, a conta fecha com o extrato \(R\$\s?2\.882,59\)\./)
      expect(screen.queryByTestId('opening-balance-suggestion')).not.toBeInTheDocument()
    })

    it('deve manter o aviso mesmo quando a API para de devolver a sugestão', async () => {
      const { rerender } = renderBanner()
      await userEvent.setup().click(accept())
      await screen.findByTestId('opening-balance-applied')

      // O saldo inicial deixou de ser zero: a prévia volta sem a sugestão
      rerender(<OpeningBalanceSuggestion accountId="acc-itau" accountName="Itaú" suggestion={null} />)

      expect(screen.getByTestId('opening-balance-applied')).toBeInTheDocument()
    })

    it('deve continuar na sugestão quando a API recusa', async () => {
      mockMutateAsync.mockRejectedValue(new Error('falhou'))
      renderBanner()

      await userEvent.setup().click(accept())

      await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled())
      expect(screen.getByTestId('opening-balance-suggestion')).toBeInTheDocument()
      expect(screen.queryByTestId('opening-balance-applied')).not.toBeInTheDocument()
    })

    it('deve bloquear os botões enquanto grava', () => {
      mockPending = true
      renderBanner()

      expect(screen.getByRole('button', { name: 'Definindo...' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Agora não' })).toBeDisabled()
    })
  })

  describe('desfazer', () => {
    it('deve devolver o saldo inicial zero e a data que a conta tinha', async () => {
      renderBanner()
      const user = userEvent.setup()
      await user.click(accept())
      await screen.findByTestId('opening-balance-applied')
      mockMutateAsync.mockClear()

      await user.click(screen.getByRole('button', { name: 'Desfazer' }))

      expect(mockMutateAsync).toHaveBeenCalledWith({
        accountId:          'acc-itau',
        initialBalance:     0,
        initialBalanceDate: '2026-10-01T00:00:00',
      })
      expect(await screen.findByTestId('opening-balance-suggestion')).toBeInTheDocument()
    })

    it('deve poder aplicar de novo depois de desfazer, mesmo sem a sugestão vinda da API', async () => {
      const { rerender } = renderBanner()
      const user = userEvent.setup()
      await user.click(accept())
      await screen.findByTestId('opening-balance-applied')
      rerender(<OpeningBalanceSuggestion accountId="acc-itau" accountName="Itaú" suggestion={null} />)

      await user.click(screen.getByRole('button', { name: 'Desfazer' }))
      await screen.findByTestId('opening-balance-suggestion')
      mockMutateAsync.mockClear()
      await user.click(accept())

      expect(mockMutateAsync).toHaveBeenCalledWith(expect.objectContaining({ initialBalance: 3697.39 }))
    })

    it('deve continuar aplicado quando desfazer falha', async () => {
      renderBanner()
      const user = userEvent.setup()
      await user.click(accept())
      await screen.findByTestId('opening-balance-applied')
      mockMutateAsync.mockRejectedValue(new Error('falhou'))

      await user.click(screen.getByRole('button', { name: 'Desfazer' }))

      await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(2))
      expect(screen.getByTestId('opening-balance-applied')).toBeInTheDocument()
    })

    it('deve devolver data nula quando a conta não tinha data de saldo', async () => {
      renderBanner({ suggestion: { ...suggestion, currentInitialBalanceDate: null } })
      const user = userEvent.setup()
      await user.click(accept())
      await screen.findByTestId('opening-balance-applied')

      await user.click(screen.getByRole('button', { name: 'Desfazer' }))

      expect(mockMutateAsync).toHaveBeenLastCalledWith(expect.objectContaining({ initialBalance: 0, initialBalanceDate: null }))
    })
  })

  describe('agora não', () => {
    it('deve ignorar a sugestão sem alterar a conta', async () => {
      renderBanner()

      await userEvent.setup().click(screen.getByRole('button', { name: 'Agora não' }))

      expect(mockMutateAsync).not.toHaveBeenCalled()
      expect(screen.getByTestId('opening-balance-dismissed'))
        .toHaveTextContent('Sugestão de saldo inicial ignorada. Você pode ajustar depois em Contas.')
      expect(screen.queryByTestId('opening-balance-suggestion')).not.toBeInTheDocument()
    })

    it('deve permitir rever a sugestão', async () => {
      renderBanner()
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Agora não' }))

      await user.click(screen.getByRole('button', { name: 'Rever sugestão' }))

      expect(screen.getByTestId('opening-balance-suggestion')).toBeInTheDocument()
      expect(screen.queryByTestId('opening-balance-dismissed')).not.toBeInTheDocument()
    })
  })
})
