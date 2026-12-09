import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ReconciliationStatusLine from '@/features/accounts/components/ReconciliationStatusLine'
import { makeAccount, makeReconciliation } from './fixtures'

vi.mock('react-i18next', async () => (await import('./i18nMock')).accountsI18nMock)
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/features/accounts/api/useAccounts', () => ({
  useSetOpeningBalance: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
}))

const renderLine = (overrides = {}) =>
  render(<ReconciliationStatusLine reconciliation={makeReconciliation(overrides)} currency="BRL" />)

describe('ReconciliationStatusLine', () => {
  it('não deve renderizar nada enquanto a conciliação não chegou', () => {
    const { container } = render(<ReconciliationStatusLine reconciliation={undefined} currency="BRL" />)

    expect(container).toBeEmptyDOMElement()
  })

  it('deve indicar conta conciliada com a data do extrato', () => {
    renderLine()

    expect(screen.getByTestId('reconciliation-matched'))
      .toHaveTextContent('Conciliada com o extrato de 28/02/2026')
    expect(screen.queryByTestId('reconciliation-divergent')).not.toBeInTheDocument()
  })

  it('deve alertar com o valor da diferença e os dois saldos', () => {
    renderLine({
      status: 'Divergent',
      statementBalance: 1500,
      calculatedBalance: 1400,
      difference: 100,
    })

    const alert = screen.getByTestId('reconciliation-divergent')
    expect(alert).toHaveTextContent(/Diferença de R\$\s?100,00 em relação ao extrato de 28\/02\/2026/)
    expect(alert).toHaveTextContent('Saldo do banco')
    expect(alert).toHaveTextContent(/R\$\s?1\.500,00/)
    expect(alert).toHaveTextContent('Saldo calculado')
    expect(alert).toHaveTextContent(/R\$\s?1\.400,00/)
  })

  it('deve orientar a conferir importação quando faltam entradas (diferença positiva)', () => {
    renderLine({ status: 'Divergent', statementBalance: 1500, calculatedBalance: 1400, difference: 100 })

    expect(screen.getByTestId('reconciliation-divergent')).toHaveTextContent('Faltam entradas no FinanceFlow')
  })

  it('deve orientar a conferir duplicados quando sobram entradas (diferença negativa)', () => {
    renderLine({ status: 'Divergent', statementBalance: 200, calculatedBalance: 250.5, difference: -50.5 })

    const alert = screen.getByTestId('reconciliation-divergent')
    // O valor é sempre positivo no texto; o sentido vem da orientação
    expect(alert).toHaveTextContent(/Diferença de R\$\s?50,50/)
    expect(alert).not.toHaveTextContent('-')
    expect(alert).toHaveTextContent('Há entradas a mais no FinanceFlow')
  })

  it('deve convidar a importar um OFX quando não há extrato com saldo', () => {
    renderLine({ status: 'NoStatement', statementBalance: null, calculatedBalance: null, difference: null })

    expect(screen.getByTestId('reconciliation-none'))
      .toHaveTextContent('Sem extrato com saldo. Importe um OFX para conciliar esta conta.')
  })

  it('deve explicar quando a comparação é impossível', () => {
    renderLine({ status: 'Unavailable', calculatedBalance: null, difference: null })

    expect(screen.getByTestId('reconciliation-none'))
      .toHaveTextContent('o saldo inicial da conta é posterior à data do extrato')
  })

  describe('ajustar o saldo inicial', () => {
    const itau = makeAccount({ id: 'acc-1', name: 'Itaú', initialBalance: 0, balance: -734.8 })
    const divergent = {
      status: 'Divergent' as const, statementBalance: 2882.59, calculatedBalance: -734.8, difference: 3617.39,
    }
    const renderWithAccount = (overrides = {}, account = itau) =>
      render(
        <ReconciliationStatusLine
          reconciliation={makeReconciliation({ ...divergent, ...overrides })}
          currency="BRL"
          account={account}
        />,
      )

    it('deve oferecer o botão com a explicação de quanto soma ao saldo inicial', () => {
      renderWithAccount()

      const alert = screen.getByTestId('reconciliation-divergent')
      expect(screen.getByRole('button', { name: 'Ajustar saldo inicial' })).toBeInTheDocument()
      expect(alert).toHaveTextContent(/Soma R\$\s?3\.617,39 ao saldo inicial, hoje R\$\s?0,00\./)
    })

    it('deve explicar que subtrai quando a diferença é negativa', () => {
      renderWithAccount(
        { statementBalance: 200, calculatedBalance: 250.5, difference: -50.5 },
        makeAccount({ id: 'acc-1', initialBalance: 1000, balance: 250.5 }),
      )

      expect(screen.getByTestId('reconciliation-divergent'))
        .toHaveTextContent(/Subtrai R\$\s?50,50 do saldo inicial, hoje R\$\s?1\.000,00\./)
    })

    it('deve abrir a confirmação ao clicar e fechar ao cancelar', async () => {
      renderWithAccount()
      const user = userEvent.setup()

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Ajustar saldo inicial' }))
      expect(screen.getByRole('alertdialog', { name: 'Ajustar saldo inicial' })).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Cancelar' }))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })

    it('não deve oferecer o botão sem a conta (onde só se mostra a situação)', () => {
      renderLine(divergent)

      expect(screen.queryByRole('button', { name: 'Ajustar saldo inicial' })).not.toBeInTheDocument()
    })

    it('não deve oferecer o botão quando a conta está conciliada', () => {
      renderWithAccount({ status: 'Matched', difference: 0 })

      expect(screen.queryByRole('button', { name: 'Ajustar saldo inicial' })).not.toBeInTheDocument()
    })

    it('não deve oferecer o botão sem extrato com saldo', () => {
      renderWithAccount({ status: 'NoStatement', difference: null, statementBalance: null, calculatedBalance: null })

      expect(screen.queryByRole('button', { name: 'Ajustar saldo inicial' })).not.toBeInTheDocument()
    })
  })
})
