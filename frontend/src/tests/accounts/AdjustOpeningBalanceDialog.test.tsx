import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import AdjustOpeningBalanceDialog from '@/features/accounts/components/AdjustOpeningBalanceDialog'
import { makeAccount, makeReconciliation } from './fixtures'

vi.mock('react-i18next', async () => (await import('./i18nMock')).accountsI18nMock)
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

const mockMutateAsync = vi.fn()
let mockPending = false

vi.mock('@/features/accounts/api/useAccounts', () => ({
  useSetOpeningBalance: () => ({ mutateAsync: mockMutateAsync, isPending: mockPending }),
}))

// O caso do Itaú: conta criada com saldo zerado, extrato de 30/10 fecha em 2.882,59
const itau = makeAccount({
  id: 'acc-itau', name: 'Itaú', initialBalance: 0, initialBalanceDate: '2026-10-01T00:00:00', balance: -734.8,
})
const divergent = makeReconciliation({
  accountId: 'acc-itau', status: 'Divergent', statementDate: '2026-10-30T00:00:00',
  statementBalance: 2882.59, calculatedBalance: -734.8, difference: 3617.39,
})

const renderDialog = (account = itau, reconciliation = divergent, onClose = vi.fn()) => {
  render(<AdjustOpeningBalanceDialog account={account} reconciliation={reconciliation} onClose={onClose} />)
  return onClose
}

describe('AdjustOpeningBalanceDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPending = false
    mockMutateAsync.mockResolvedValue({})
  })

  it('deve ser um diálogo de confirmação com título e explicação', () => {
    renderDialog()

    const dialog = screen.getByRole('alertdialog', { name: 'Ajustar saldo inicial' })
    expect(dialog).toHaveAccessibleDescription(/Vamos somar a diferença de R\$\s?3\.617,39 ao saldo inicial da conta Itaú/)
  })

  it('deve mostrar o antes e o depois de cada valor', () => {
    renderDialog()

    const summary = screen.getByTestId('adjust-opening-summary')
    expect(summary).toHaveTextContent(/Saldo inicial\s*R\$\s?0,00\s*→\s*R\$\s?3\.617,39/)
    expect(summary).toHaveTextContent(/Válido desde\s*01\/10\/2026 \(não muda\)/)
    expect(summary).toHaveTextContent(/Saldo atual\s*-R\$\s?734,80\s*→\s*R\$\s?2\.882,59/)
    expect(summary).toHaveTextContent(/Extrato de 30\/10\/2026\s*R\$\s?2\.882,59 · passa a bater/)
  })

  it('deve avisar para importar os lançamentos que faltam antes de ajustar', () => {
    renderDialog()

    expect(screen.getByText(/Se faltam lançamentos do período, importe-os antes de ajustar/)).toBeInTheDocument()
  })

  it('deve somar a diferença ao saldo inicial mantendo a data ao confirmar', async () => {
    const onClose = renderDialog()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Ajustar saldo inicial' }))

    expect(mockMutateAsync).toHaveBeenCalledWith({
      accountId:          'acc-itau',
      initialBalance:     3617.39,
      initialBalanceDate: '2026-10-01T00:00:00',
    })
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('deve avisar o novo saldo inicial com a opção de desfazer por 9 segundos', async () => {
    renderDialog()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Ajustar saldo inicial' }))

    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1))
    const [message, options] = vi.mocked(toast.success).mock.calls[0] as [string, any]
    expect(message).toMatch(/Saldo inicial ajustado para R\$\s?3\.617,39/)
    expect(options.duration).toBe(9000)
    expect(options.action.label).toBe('Desfazer')
  })

  it('deve desfazer voltando ao saldo inicial e à data anteriores', async () => {
    renderDialog()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Ajustar saldo inicial' }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1))
    mockMutateAsync.mockClear()

    const options = vi.mocked(toast.success).mock.calls[0][1] as any
    options.action.onClick()

    expect(mockMutateAsync).toHaveBeenCalledWith({
      accountId:          'acc-itau',
      initialBalance:     0,
      initialBalanceDate: '2026-10-01T00:00:00',
    })
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Saldo inicial restaurado.'))
  })

  it('não deve fechar nem avisar quando o ajuste falha', async () => {
    mockMutateAsync.mockRejectedValue(new Error('falhou'))
    const onClose = renderDialog()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Ajustar saldo inicial' }))

    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled())
    expect(onClose).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('deve fechar sem alterar nada ao cancelar', async () => {
    const onClose = renderDialog()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(onClose).toHaveBeenCalled()
    expect(mockMutateAsync).not.toHaveBeenCalled()
  })

  it('deve fechar com Esc', async () => {
    const onClose = renderDialog()

    await userEvent.setup().keyboard('{Escape}')

    expect(onClose).toHaveBeenCalled()
    expect(mockMutateAsync).not.toHaveBeenCalled()
  })

  it('deve bloquear os botões enquanto ajusta', async () => {
    mockPending = true
    const onClose = renderDialog()

    expect(screen.getByRole('button', { name: 'Ajustando...' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    await userEvent.setup().keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
  })

  describe('diferença negativa (sobram entradas)', () => {
    const extra = makeReconciliation({
      accountId: 'acc-itau', status: 'Divergent', statementDate: '2026-10-30T00:00:00',
      statementBalance: 200, calculatedBalance: 250.5, difference: -50.5,
    })
    const account = makeAccount({ id: 'acc-itau', name: 'Itaú', initialBalance: 1000, balance: 250.5 })

    it('deve subtrair a diferença do saldo inicial', async () => {
      renderDialog(account, extra)
      const user = userEvent.setup()

      const summary = screen.getByTestId('adjust-opening-summary')
      expect(summary).toHaveTextContent(/Saldo inicial\s*R\$\s?1\.000,00\s*→\s*R\$\s?949,50/)
      expect(summary).toHaveTextContent(/Saldo atual\s*R\$\s?250,50\s*→\s*R\$\s?200,00/)
      expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription(/Vamos subtrair a diferença de R\$\s?50,50 do saldo inicial/)

      await user.click(screen.getByRole('button', { name: 'Ajustar saldo inicial' }))
      expect(mockMutateAsync).toHaveBeenCalledWith(expect.objectContaining({ initialBalance: 949.5 }))
    })
  })

  it('deve somar centavos sem erro de ponto flutuante', async () => {
    const account = makeAccount({ id: 'acc-itau', name: 'Itaú', initialBalance: 0.1, balance: 0.1 })
    renderDialog(account, makeReconciliation({
      accountId: 'acc-itau', status: 'Divergent', statementBalance: 0.3, calculatedBalance: 0.1, difference: 0.2,
    }))

    await userEvent.setup().click(screen.getByRole('button', { name: 'Ajustar saldo inicial' }))

    expect(mockMutateAsync).toHaveBeenCalledWith(expect.objectContaining({ initialBalance: 0.3 }))
  })

  it('deve manter a data em branco quando a conta não tem data de saldo', async () => {
    const semData = makeAccount({ id: 'acc-itau', name: 'Itaú', initialBalance: 0, initialBalanceDate: null, balance: 100 })
    renderDialog(semData, divergent)

    expect(within(screen.getByTestId('adjust-opening-summary')).getByText('Sem data definida')).toBeInTheDocument()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Ajustar saldo inicial' }))
    expect(mockMutateAsync).toHaveBeenCalledWith(expect.objectContaining({ initialBalanceDate: null }))
  })
})
