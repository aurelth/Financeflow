import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Select, { type SelectOption } from '@/components/ui/Select'

const options: SelectOption[] = [
  { value: 'casa', label: 'Casa' },
  { value: 'casa|aluguel', label: 'Aluguel', indent: true, triggerLabel: 'Casa › Aluguel' },
  { value: 'carro', label: 'Carro' },
]

describe('Select — opções recuadas', () => {
  it('deve mostrar no campo o triggerLabel da opção escolhida', () => {
    render(<Select value="casa|aluguel" onChange={vi.fn()} options={options} aria-label="Categoria" />)

    expect(screen.getByRole('combobox', { name: 'Categoria' })).toHaveTextContent('Casa › Aluguel')
  })

  it('deve mostrar o rótulo simples quando a opção não tem triggerLabel', () => {
    render(<Select value="casa" onChange={vi.fn()} options={options} aria-label="Categoria" />)

    expect(screen.getByRole('combobox', { name: 'Categoria' })).toHaveTextContent(/^Casa$/)
  })

  it('deve listar a opção com o rótulo curto, não o triggerLabel', async () => {
    const user = userEvent.setup()
    render(<Select value="" onChange={vi.fn()} options={options} aria-label="Categoria" />)

    await user.click(screen.getByRole('combobox', { name: 'Categoria' }))
    const listbox = await screen.findByRole('listbox')

    expect(within(listbox).getByRole('option', { name: 'Aluguel' })).toBeInTheDocument()
    expect(within(listbox).queryByText('Casa › Aluguel')).not.toBeInTheDocument()
  })

  it('deve recuar só as opções marcadas com indent', async () => {
    const user = userEvent.setup()
    render(<Select value="" onChange={vi.fn()} options={options} aria-label="Categoria" />)

    await user.click(screen.getByRole('combobox', { name: 'Categoria' }))
    const items = within(await screen.findByRole('listbox')).getAllByRole('option')

    expect(items.map(o => within(o).queryByTestId('select-option-indent') !== null)).toEqual([false, true, false])
  })

  it('deve entregar o valor da opção recuada ao escolher', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Select value="" onChange={onChange} options={options} aria-label="Categoria" />)

    await user.click(screen.getByRole('combobox', { name: 'Categoria' }))
    await user.click(await screen.findByRole('option', { name: 'Aluguel' }))

    expect(onChange).toHaveBeenCalledWith('casa|aluguel')
  })
})
