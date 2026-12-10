import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AccountSelect from '@/features/accounts/components/AccountSelect'
import type { Account } from '@/features/accounts/types/account.types'
import { makeAccount, nubank } from './fixtures'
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

  describe('destaque de "Reconhecer automaticamente"', () => {
    const hasSparkles = (el: HTMLElement) => !!el.querySelector('svg.lucide-sparkles')

    it('deve destacar o gatilho enquanto a escolha é reconhecer automaticamente', () => {
      mockAccounts = [makeAccount(), nubank]
      render(<AccountSelect value="" onChange={vi.fn()} emptyOption="auto" />)

      const trigger = screen.getByRole('combobox')
      expect(hasSparkles(trigger)).toBe(true)
      expect(trigger).toHaveStyle({ fontWeight: '600' })
    })

    it('deve voltar ao visual normal quando uma conta é escolhida', () => {
      mockAccounts = [makeAccount(), nubank]
      render(<AccountSelect value="acc-2" onChange={vi.fn()} emptyOption="auto" />)

      const trigger = screen.getByRole('combobox')
      expect(hasSparkles(trigger)).toBe(false)
      expect(trigger).not.toHaveStyle({ fontWeight: '600' })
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
