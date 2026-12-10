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

describe('Select — cor da opção escolhida (accent)', () => {
  const colored: SelectOption[] = [
    { value: 'a', label: 'Itaú',   accent: '#ec7000' },
    { value: 'b', label: 'Nubank', accent: '#8a05be' },
    { value: 'c', label: 'Dinheiro' },
  ]
  const trigger = () => screen.getByRole('combobox', { name: 'Conta' })

  it('deve acender a bolinha na cor da opção escolhida e pôr o texto em negrito', () => {
    render(<Select value="b" onChange={vi.fn()} options={colored} aria-label="Conta" />)

    expect(within(trigger()).getByTestId('select-accent-dot')).toHaveStyle({ background: '#8a05be' })
    expect(trigger()).toHaveStyle({ fontWeight: '600' })
  })

  it('deve manter o gatilho como sempre quando a opção escolhida não tem cor', () => {
    render(<Select value="c" onChange={vi.fn()} options={colored} aria-label="Conta" />)

    expect(within(trigger()).queryByTestId('select-accent-dot')).not.toBeInTheDocument()
    expect(trigger()).not.toHaveStyle({ fontWeight: '600' })
  })

  it('deve manter o gatilho como sempre quando nada foi escolhido', () => {
    render(<Select value="" onChange={vi.fn()} options={colored} placeholder="Escolha" aria-label="Conta" />)

    expect(within(trigger()).queryByTestId('select-accent-dot')).not.toBeInTheDocument()
    expect(trigger()).not.toHaveStyle({ fontWeight: '600' })
  })

  it('deve colorir na lista só a linha da opção escolhida', async () => {
    const user = userEvent.setup()
    render(<Select value="a" onChange={vi.fn()} options={colored} aria-label="Conta" />)

    await user.click(trigger())
    const items = within(await screen.findByRole('listbox')).getAllByRole('option')

    expect(within(items[0]).getByTestId('select-option-accent-dot')).toHaveStyle({ background: '#ec7000' })
    expect(within(items[1]).queryByTestId('select-option-accent-dot')).not.toBeInTheDocument()
    expect(within(items[2]).queryByTestId('select-option-accent-dot')).not.toBeInTheDocument()
  })

  it('deve passar a cor para a nova opção ao escolher', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Select value="a" onChange={vi.fn()} options={colored} aria-label="Conta" />)

    expect(within(trigger()).getByTestId('select-accent-dot')).toHaveStyle({ background: '#ec7000' })
    rerender(<Select value="b" onChange={vi.fn()} options={colored} aria-label="Conta" />)
    expect(within(trigger()).getByTestId('select-accent-dot')).toHaveStyle({ background: '#8a05be' })

    await user.click(trigger())
    const items = within(await screen.findByRole('listbox')).getAllByRole('option')
    expect(within(items[0]).queryByTestId('select-option-accent-dot')).not.toBeInTheDocument()
    expect(within(items[1]).getByTestId('select-option-accent-dot')).toHaveStyle({ background: '#8a05be' })
  })

  it('deve deixar o estilo recebido de fora valer sobre o da cor', () => {
    render(<Select value="a" onChange={vi.fn()} options={colored} aria-label="Conta" style={{ fontWeight: 400 }} />)

    expect(trigger()).toHaveStyle({ fontWeight: '400' })
  })
})

describe('Select — rodapé e aviso de abertura', () => {
  const trigger = () => screen.getByRole('combobox', { name: 'Categoria' })
  const footer = () => <label><input type="checkbox" />Aplicar também aos iguais</label>

  it('deve mostrar o rodapé só com o menu aberto', async () => {
    const user = userEvent.setup()
    const renderFooter = vi.fn(footer)
    render(<Select value="" onChange={vi.fn()} options={options} aria-label="Categoria" renderFooter={renderFooter} />)

    expect(screen.queryByTestId('select-footer')).not.toBeInTheDocument()
    expect(renderFooter).not.toHaveBeenCalled()

    await user.click(trigger())

    expect(await screen.findByTestId('select-footer')).toHaveTextContent('Aplicar também aos iguais')
    // O rodapé fica fora da lista de opções
    expect(within(await screen.findByRole('listbox')).queryByTestId('select-footer')).not.toBeInTheDocument()
  })

  it('não deve mostrar o rodapé quando a função devolve null', async () => {
    const user = userEvent.setup()
    render(<Select value="" onChange={vi.fn()} options={options} aria-label="Categoria" renderFooter={() => null} />)

    await user.click(trigger())
    await screen.findByRole('listbox')

    expect(screen.queryByTestId('select-footer')).not.toBeInTheDocument()
  })

  it('deve manter o menu aberto ao usar o rodapé', async () => {
    const user = userEvent.setup()
    render(<Select value="" onChange={vi.fn()} options={options} aria-label="Categoria" renderFooter={footer} />)

    await user.click(trigger())
    await user.click(await screen.findByRole('checkbox', { name: 'Aplicar também aos iguais' }))

    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Aplicar também aos iguais' })).toBeChecked()
  })

  it('deve levar o Tab para o rodapé em vez de fechar o menu', async () => {
    const user = userEvent.setup()
    render(<Select value="" onChange={vi.fn()} options={options} aria-label="Categoria" renderFooter={footer} />)

    await user.click(trigger())
    await screen.findByRole('listbox')
    await user.keyboard('{Tab}')

    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Aplicar também aos iguais' })).toHaveFocus()
  })

  it('deve fechar o menu com o Tab quando não há rodapé', async () => {
    const user = userEvent.setup()
    render(<Select value="" onChange={vi.fn()} options={options} aria-label="Categoria" />)

    await user.click(trigger())
    await screen.findByRole('listbox')
    await user.keyboard('{Tab}')

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('deve avisar quando o menu abre, quando uma opção é escolhida e quando fecha com Escape', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Select value="" onChange={vi.fn()} options={options} aria-label="Categoria" onOpenChange={onOpenChange} />)

    await user.click(trigger())
    expect(onOpenChange).toHaveBeenLastCalledWith(true)

    await user.click(await screen.findByRole('option', { name: 'Carro' }))
    expect(onOpenChange).toHaveBeenLastCalledWith(false)

    await user.click(trigger())
    expect(onOpenChange).toHaveBeenLastCalledWith(true)
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    expect(onOpenChange).toHaveBeenCalledTimes(4)
  })
})
