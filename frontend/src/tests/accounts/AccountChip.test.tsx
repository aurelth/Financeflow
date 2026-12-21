import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import AccountChip from '@/features/accounts/components/AccountChip'

describe('AccountChip', () => {
  it('deve mostrar o nome da conta', () => {
    render(<AccountChip name="Mercado Pago" color="#009ee3" />)

    expect(screen.getByTestId('account-chip')).toHaveTextContent('Mercado Pago')
  })

  it('deve usar a cor da conta na bolinha', () => {
    render(<AccountChip name="Itaú" color="#ec7000" />)

    expect(screen.getByTestId('account-chip').firstElementChild).toHaveStyle({ background: '#ec7000' })
  })

  it.each([undefined, null, ''])('deve usar a cor da marca quando a conta não tem cor (%s)', (color) => {
    render(<AccountChip name="Nubank" color={color} />)

    expect(screen.getByTestId('account-chip').innerHTML).toContain('var(--ff-brand)')
  })

  it('não deve estourar a linha com um nome muito grande', () => {
    render(<AccountChip name={'Conta '.repeat(40)} color="#10b981" />)

    expect(screen.getByTestId('account-chip')).toHaveClass('max-w-full')
    expect(screen.getByText(/Conta/)).toHaveClass('truncate')
  })
})
