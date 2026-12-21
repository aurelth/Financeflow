import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AccountSelect from '@/features/accounts/components/AccountSelect'
import type { Account } from '@/features/accounts/types/account.types'
import { itau, makeAccount, nubank } from './fixtures'
import { chooseOption } from '../selectOption'

vi.mock('react-i18next', async () => (await import('./i18nMock')).accountsI18nMock)

let mockAccounts: Account[] = []
const mockUseAccounts = vi.fn((_includeArchived?: boolean) => ({ data: mockAccounts }))

vi.mock('@/features/accounts/api/useAccounts', () => ({
  useAccounts: (includeArchived?: boolean) => mockUseAccounts(includeArchived),
}))

const archived = makeAccount({ id: 'acc-9', name: 'Antiga', isDefault: false, isArchived: true })

describe('AccountSelect', () => {
  it('deve listar as contas e disparar onChange com o id', async () => {
    mockAccounts = [makeAccount(), nubank]
    const onChange = vi.fn()
    render(<AccountSelect value="acc-1" onChange={onChange} />)

    await chooseOption(userEvent.setup(), screen.getByLabelText('Conta'), 'acc-2')
    expect(onChange).toHaveBeenCalledWith('acc-2')
  })

  it('deve oferecer "Todas as contas" como opção vazia em filtros', async () => {
    mockAccounts = [makeAccount(), nubank]
    render(<AccountSelect value="" onChange={vi.fn()} emptyOption="all" />)

    await userEvent.setup().click(screen.getByRole('combobox'))
    expect(screen.getByRole('option', { name: 'Todas as contas' })).toHaveAttribute('data-value', '')
  })

  it('deve oferecer "Reconhecer automaticamente" no upload de OFX', async () => {
    mockAccounts = [makeAccount(), nubank]
    render(<AccountSelect value="" onChange={vi.fn()} emptyOption="auto" />)

    await userEvent.setup().click(screen.getByRole('combobox'))
    expect(screen.getByRole('option', { name: 'Reconhecer automaticamente' })).toBeInTheDocument()
  })

  it('deve mostrar o placeholder e não oferecer opção vazia quando a escolha é obrigatória', async () => {
    mockAccounts = [makeAccount(), nubank]
    render(<AccountSelect value="" onChange={vi.fn()} placeholder="Escolha a conta" />)

    const trigger = screen.getByRole('combobox')
    expect(trigger).toHaveTextContent('Escolha a conta')

    await userEvent.setup().click(trigger)
    const options = within(screen.getByRole('listbox')).getAllByRole('option')
    expect(options.map(o => o.textContent?.trim())).toEqual(['Conta principal', 'Nubank'])
  })

  describe('destaque de "Reconhecer automaticamente"', () => {
    const hasSparkles = (el: HTMLElement) => !!el.querySelector('svg.lucide-sparkles')

    it('deve destacar o gatilho enquanto a escolha é reconhecer automaticamente', () => {
      mockAccounts = [makeAccount(), nubank]
      render(<AccountSelect value="" onChange={vi.fn()} emptyOption="auto" />)

      const trigger = screen.getByRole('combobox')
      expect(hasSparkles(trigger)).toBe(true)
      expect(trigger).toHaveStyle({ fontWeight: '600' })
    })

    it('deve tirar o destaque da marca quando uma conta é escolhida', () => {
      mockAccounts = [makeAccount(), nubank]
      render(<AccountSelect value="acc-2" onChange={vi.fn()} emptyOption="auto" />)

      expect(hasSparkles(screen.getByRole('combobox'))).toBe(false)
    })

    it('deve manter a opção destacada também na lista aberta', async () => {
      mockAccounts = [makeAccount(), nubank]
      render(<AccountSelect value="acc-2" onChange={vi.fn()} emptyOption="auto" />)

      await userEvent.setup().click(screen.getByRole('combobox'))

      expect(hasSparkles(screen.getByRole('option', { name: 'Reconhecer automaticamente' }))).toBe(true)
      expect(hasSparkles(screen.getByRole('option', { name: 'Nubank' }))).toBe(false)
    })

    it.each(['all', 'default'] as const)('não deve destacar a opção vazia de "%s"', (emptyOption) => {
      mockAccounts = [makeAccount(), nubank]
      render(<AccountSelect value="" onChange={vi.fn()} emptyOption={emptyOption} />)

      const trigger = screen.getByRole('combobox')
      expect(hasSparkles(trigger)).toBe(false)
      expect(trigger).not.toHaveStyle({ fontWeight: '600' })
    })

    it('deve deixar o estilo recebido de fora valer sobre o destaque', () => {
      mockAccounts = [makeAccount(), nubank]
      render(<AccountSelect value="" onChange={vi.fn()} emptyOption="auto" style={{ fontWeight: 400 }} />)

      expect(screen.getByRole('combobox')).toHaveStyle({ fontWeight: '400' })
    })
  })

  describe('cor da conta escolhida', () => {
    const itauLaranja  = { ...itau, color: '#ec7000' }
    const nubankRoxo   = { ...nubank, color: '#8a05be' }
    const dotOf = (el: HTMLElement, testId: string) => within(el).queryByTestId(testId)

    it('deve mostrar no gatilho a bolinha na cor da conta escolhida, em negrito', () => {
      mockAccounts = [makeAccount(), nubankRoxo, itauLaranja]
      render(<AccountSelect value="acc-2" onChange={vi.fn()} emptyOption="auto" />)

      const trigger = screen.getByRole('combobox')
      expect(dotOf(trigger, 'select-accent-dot')).toHaveStyle({ background: '#8a05be' })
      expect(trigger).toHaveStyle({ fontWeight: '600' })
    })

    it('deve mudar para a cor de cada conta ao trocar a escolha', () => {
      mockAccounts = [makeAccount(), nubankRoxo, itauLaranja]
      const { rerender } = render(<AccountSelect value="acc-2" onChange={vi.fn()} emptyOption="auto" />)
      expect(dotOf(screen.getByRole('combobox'), 'select-accent-dot')).toHaveStyle({ background: '#8a05be' })

      rerender(<AccountSelect value="acc-3" onChange={vi.fn()} emptyOption="auto" />)
      expect(dotOf(screen.getByRole('combobox'), 'select-accent-dot')).toHaveStyle({ background: '#ec7000' })
    })

    it('deve ficar sem cor enquanto nenhuma conta foi escolhida', () => {
      mockAccounts = [makeAccount(), nubankRoxo, itauLaranja]
      render(<AccountSelect value="" onChange={vi.fn()} emptyOption="all" />)

      const trigger = screen.getByRole('combobox')
      expect(dotOf(trigger, 'select-accent-dot')).toBeNull()
      expect(trigger).not.toHaveStyle({ fontWeight: '600' })
    })

    it('deve colorir na lista aberta só a conta escolhida, deixando as outras como estão', async () => {
      mockAccounts = [makeAccount(), nubankRoxo, itauLaranja]
      render(<AccountSelect value="acc-3" onChange={vi.fn()} emptyOption="auto" />)

      await userEvent.setup().click(screen.getByRole('combobox'))

      expect(dotOf(screen.getByRole('option', { name: 'Itaú' }), 'select-option-accent-dot'))
        .toHaveStyle({ background: '#ec7000' })
      expect(dotOf(screen.getByRole('option', { name: 'Nubank' }), 'select-option-accent-dot')).toBeNull()
      expect(dotOf(screen.getByRole('option', { name: 'Conta principal' }), 'select-option-accent-dot')).toBeNull()
      expect(dotOf(screen.getByRole('option', { name: 'Reconhecer automaticamente' }), 'select-option-accent-dot')).toBeNull()
    })

    it('deve valer também nos seletores de filtro e de formulário', () => {
      mockAccounts = [makeAccount(), nubankRoxo]

      const { unmount } = render(<AccountSelect value="acc-2" onChange={vi.fn()} emptyOption="all" size="sm" />)
      expect(dotOf(screen.getByRole('combobox'), 'select-accent-dot')).toHaveStyle({ background: '#8a05be' })
      unmount()

      render(<AccountSelect value="acc-2" onChange={vi.fn()} />)
      expect(dotOf(screen.getByRole('combobox'), 'select-accent-dot')).toHaveStyle({ background: '#8a05be' })
    })

    it('não deve colorir quando a conta não tem cor', () => {
      mockAccounts = [makeAccount(), { ...nubank, color: '' }]
      render(<AccountSelect value="acc-2" onChange={vi.fn()} />)

      expect(dotOf(screen.getByRole('combobox'), 'select-accent-dot')).toBeNull()
    })
  })

  it('não deve renderizar nada com hideWhenSingle quando só existe uma conta', () => {
    mockAccounts = [makeAccount()]
    const { container } = render(<AccountSelect value="" onChange={vi.fn()} hideWhenSingle />)

    expect(container).toBeEmptyDOMElement()
  })

  it('não deve listar contas arquivadas, exceto a que já está em uso', async () => {
    mockAccounts = [makeAccount(), nubank, archived]

    const { unmount } = render(<AccountSelect value="acc-1" onChange={vi.fn()} />)
    await userEvent.setup().click(screen.getByRole('combobox'))
    expect(screen.queryByRole('option', { name: /Antiga/ })).not.toBeInTheDocument()
    unmount()

    render(<AccountSelect value="acc-9" onChange={vi.fn()} currentAccountId="acc-9" />)
    await userEvent.setup().click(screen.getByRole('combobox'))
    expect(screen.getByRole('option', { name: 'Antiga (Arquivada)' })).toBeInTheDocument()
    expect(mockUseAccounts).toHaveBeenLastCalledWith(true)
  })
})
