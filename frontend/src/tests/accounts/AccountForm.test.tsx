import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import AccountForm from '@/features/accounts/components/AccountForm'
import { nubank } from './fixtures'
import { chooseOption } from '../selectOption'

vi.mock('react-i18next', async () => (await import('./i18nMock')).accountsI18nMock)
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

const mockCreate = vi.fn()
const mockUpdate = vi.fn()

vi.mock('@/features/accounts/api/useAccounts', () => ({
  useCreateAccount: () => ({ mutate: mockCreate, isPending: false }),
  useUpdateAccount: () => ({ mutate: mockUpdate, isPending: false }),
}))

describe('AccountForm', () => {
  beforeEach(() => vi.clearAllMocks())

  it('deve exigir o nome da conta', async () => {
    render(<AccountForm onClose={vi.fn()} />)
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(toast.error).toHaveBeenCalledWith('Informe o nome da conta.')
    expect(mockCreate).not.toHaveBeenCalled()
  })

  it('deve criar a conta com os dados informados e valores nulos nos opcionais vazios', async () => {
    render(<AccountForm onClose={vi.fn()} />)
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Nome'), '  Itaú  ')
    await chooseOption(user, screen.getByLabelText('Tipo'), 'Savings')
    await user.clear(screen.getByLabelText('Saldo inicial'))
    await user.type(screen.getByLabelText('Saldo inicial'), '150.5')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(mockCreate).toHaveBeenCalledWith(
      {
        name: 'Itaú',
        type: 'Savings',
        bankName: null,
        initialBalance: 150.5,
        initialBalanceDate: null,
        currency: null,
        color: '#10b981',
        icon: null,
      },
      expect.any(Object),
    )
  })

  it('deve atualizar mantendo moeda, ícone e estado de arquivamento da conta', async () => {
    render(<AccountForm account={nubank} onClose={vi.fn()} />)
    const user = userEvent.setup()

    expect(screen.getByLabelText('Nome')).toHaveValue('Nubank')
    await user.clear(screen.getByLabelText('Nome'))
    await user.type(screen.getByLabelText('Nome'), 'Nubank Roxinho')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Nubank Roxinho',
        bankName: 'Nubank',
        currency: 'BRL',
        icon: 'landmark',
        isArchived: false,
      }),
      expect.any(Object),
    )
    expect(mockCreate).not.toHaveBeenCalled()
  })

  describe('saldo inicial', () => {
    it('deve ser um campo de texto formatado, sem as setas do campo numérico', async () => {
      render(<AccountForm account={{ ...nubank, initialBalance: 3617.39 }} onClose={vi.fn()} />)

      const field = screen.getByLabelText('Saldo inicial')
      expect(field).toHaveAttribute('type', 'text')
      expect(field).toHaveAttribute('inputmode', 'decimal')
      expect(field).toHaveValue('3.617,39')
    })

    it('deve deixar digitar 3617,39 e enviar o valor numérico', async () => {
      render(<AccountForm onClose={vi.fn()} />)
      const user = userEvent.setup()

      await user.type(screen.getByLabelText('Nome'), 'Itaú')
      await user.click(screen.getByLabelText('Saldo inicial'))
      await user.keyboard('3617,39')
      expect(screen.getByLabelText('Saldo inicial')).toHaveValue('3.617,39')

      await user.click(screen.getByRole('button', { name: 'Salvar' }))

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Itaú', initialBalance: 3617.39 }),
        expect.any(Object),
      )
    })

    it('deve deixar apagar o zero e enviar 0 quando fica vazio', async () => {
      render(<AccountForm onClose={vi.fn()} />)
      const user = userEvent.setup()

      await user.type(screen.getByLabelText('Nome'), 'Carteira')
      await user.clear(screen.getByLabelText('Saldo inicial'))
      expect(screen.getByLabelText('Saldo inicial')).toHaveValue('')
      await user.click(screen.getByRole('button', { name: 'Salvar' }))

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ initialBalance: 0 }),
        expect.any(Object),
      )
    })

    it('deve enviar saldo negativo pelo interruptor "Negativo"', async () => {
      render(<AccountForm onClose={vi.fn()} />)
      const user = userEvent.setup()

      await user.type(screen.getByLabelText('Nome'), 'Cartão')
      await user.click(screen.getByLabelText('Saldo inicial'))
      await user.keyboard('76,98')
      await user.click(screen.getByRole('switch', { name: 'Saldo negativo' }))
      await user.click(screen.getByRole('button', { name: 'Salvar' }))

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ initialBalance: -76.98 }),
        expect.any(Object),
      )
    })

    it('deve mostrar o saldo negativo da conta ao editar', () => {
      render(<AccountForm account={{ ...nubank, initialBalance: -734.8 }} onClose={vi.fn()} />)

      expect(screen.getByLabelText('Saldo inicial')).toHaveValue('-734,80')
      expect(screen.getByRole('switch', { name: 'Saldo negativo' })).toBeChecked()
    })

    it('deve explicar que o saldo vale no fim da data escolhida', () => {
      render(<AccountForm onClose={vi.fn()} />)

      const hint = 'O saldo vale no fim deste dia. Lançamentos dessa data e anteriores não entram no cálculo.'
      expect(screen.getByText(hint)).toBeInTheDocument()
      expect(screen.getByLabelText('Saldo inicial')).toHaveAccessibleDescription(hint)
    })
  })

  it('deve fechar ao cancelar', async () => {
    const onClose = vi.fn()
    render(<AccountForm onClose={onClose} />)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalled()
  })
})
