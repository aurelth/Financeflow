import { useState } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MoneyInput from '@/components/ui/MoneyInput'

const locale = vi.hoisted(() => ({ language: 'pt-BR', currency: 'BRL' }))

vi.mock('@/hooks/useLocale', () => ({ useLocale: () => locale }))

const onValue = vi.fn()

function Harness({ initial = 0, allowNegative = true }: { initial?: number; allowNegative?: boolean }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <MoneyInput
        id="saldo"
        label="Saldo inicial"
        negativeLabel="Negativo"
        negativeAriaLabel="Saldo negativo"
        allowNegative={allowNegative}
        value={value}
        onChange={v => { setValue(v); onValue(v) }}
      />
      <button type="button" onClick={() => setValue(-250.5)}>definir de fora</button>
      <output data-testid="valor">{String(value)}</output>
    </>
  )
}

const field = () => screen.getByLabelText('Saldo inicial') as HTMLInputElement

describe('MoneyInput', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    locale.language = 'pt-BR'
    locale.currency = 'BRL'
  })

  describe('aparência', () => {
    it('deve ser um campo de texto com teclado decimal, sem setas de número', () => {
      render(<Harness initial={3617.39} />)

      expect(field()).toHaveAttribute('type', 'text')
      expect(field()).toHaveAttribute('inputmode', 'decimal')
      expect(field()).toHaveAttribute('autocomplete', 'off')
      expect(field()).toHaveValue('3.617,39')
    })

    it('deve mostrar o símbolo da moeda fixo antes do valor', () => {
      render(<Harness />)
      expect(screen.getByText('R$')).toBeInTheDocument()
    })

    it('deve usar o símbolo da moeda informada, igual ao do formatCurrency', () => {
      render(<MoneyInput id="x" label="Valor" value={0} onChange={vi.fn()} currency="USD" />)
      expect(screen.getByText('$')).toBeInTheDocument()
    })

    it('deve usar a moeda do perfil quando nenhuma é informada', () => {
      locale.currency = 'EUR'
      render(<MoneyInput id="x" label="Valor" value={0} onChange={vi.fn()} />)
      expect(screen.getByText('€')).toBeInTheDocument()
    })

    it('deve mostrar o placeholder no formato do idioma', () => {
      render(<Harness />)
      expect(field()).toHaveAttribute('placeholder', '0,00')
    })

    it('deve associar o rótulo e a descrição ao campo', () => {
      render(
        <>
          <MoneyInput id="x" label="Valor" value={0} onChange={vi.fn()} aria-describedby="dica" />
          <p id="dica">Dica</p>
        </>,
      )
      expect(screen.getByLabelText('Valor')).toHaveAccessibleDescription('Dica')
    })

    it('deve usar o aria-label quando não há rótulo visível', () => {
      render(<MoneyInput id="x" aria-label="Meta" value={0} onChange={vi.fn()} />)
      expect(screen.getByLabelText('Meta')).toBeInTheDocument()
    })
  })

  describe('digitação', () => {
    it('deve formatar 3617,39 como 3.617,39 e informar o valor numérico', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('3617,39')

      expect(field()).toHaveValue('3.617,39')
      expect(onValue).toHaveBeenLastCalledWith(3617.39)
      expect(screen.getByTestId('valor')).toHaveTextContent('3617.39')
    })

    it('deve substituir o "0,00" ao digitar, pois o foco seleciona tudo', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await waitFor(() => expect(field().selectionStart).toBe(0))
      expect(field().selectionEnd).toBe('0,00'.length)

      await user.keyboard('5')
      expect(field()).toHaveValue('5')
    })

    it('deve deixar apagar o zero e ficar vazio, valendo 0', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await waitFor(() => expect(field().selectionEnd).toBe(4))
      await user.keyboard('{Backspace}')

      expect(field()).toHaveValue('')
      expect(onValue).toHaveBeenLastCalledWith(0)
    })

    it('deve completar para 0,00 ao sair do campo vazio', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await waitFor(() => expect(field().selectionEnd).toBe(4))
      await user.keyboard('{Backspace}')
      await user.tab()

      expect(field()).toHaveValue('0,00')
    })

    it('deve completar os centavos ao sair do campo', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('12,5')
      await user.tab()

      expect(field()).toHaveValue('12,50')
      expect(onValue).toHaveBeenLastCalledWith(12.5)
    })

    it('deve transformar o ponto do teclado numérico em separador decimal', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('3617.39')

      expect(field()).toHaveValue('3.617,39')
      expect(onValue).toHaveBeenLastCalledWith(3617.39)
    })

    it('deve limitar a 2 casas decimais', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('1,2345')

      expect(field()).toHaveValue('1,23')
    })

    it('deve limitar a 13 dígitos inteiros', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('12345678901234567')

      expect(field()).toHaveValue('1.234.567.890.123')
    })

    it('deve ignorar letras', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('a1b2c')

      expect(field()).toHaveValue('12')
    })

    it('deve manter o cursor ao digitar no meio do número', async () => {
      render(<Harness initial={3617.39} />)
      const user = userEvent.setup()

      await user.click(field())
      await waitFor(() => expect(field().selectionEnd).toBe(8))
      field().setSelectionRange(1, 1)
      await user.keyboard('9')
      await user.keyboard('8')

      expect(field()).toHaveValue('398.617,39')
      expect(onValue).toHaveBeenLastCalledWith(398617.39)
      await waitFor(() => expect(field().selectionStart).toBe(3))
    })

    it('apagar o separador de milhar só move o cursor, sem apagar dígito', async () => {
      render(<Harness initial={3617.39} />)
      const user = userEvent.setup()

      await user.click(field())
      await waitFor(() => expect(field().selectionEnd).toBe(8))
      field().setSelectionRange(2, 2) // logo depois do ponto de "3.617,39"
      await user.keyboard('{Backspace}')

      expect(field()).toHaveValue('3.617,39')
      expect(onValue).toHaveBeenLastCalledWith(3617.39)
    })
  })

  describe('colar', () => {
    it.each([
      ['R$ 3.617,39', '3.617,39', 3617.39],
      ['3617.39', '3.617,39', 3617.39],
      ['3,617.39', '3.617,39', 3617.39],
      ['3617,39', '3.617,39', 3617.39],
      ['1.234', '1.234', 1234],
      ['-R$ 12,50', '-12,50', -12.5],
    ])('deve entender "%s"', async (pasted, shown, value) => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await waitFor(() => expect(field().selectionEnd).toBe(4))
      await user.paste(pasted)

      expect(field()).toHaveValue(shown)
      expect(onValue).toHaveBeenLastCalledWith(value)
    })
  })

  describe('valor negativo', () => {
    it('deve aceitar o menos digitado e pintar o valor de despesa', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('-734,8')

      expect(field()).toHaveValue('-734,8')
      expect(onValue).toHaveBeenLastCalledWith(-734.8)
      expect(screen.getByRole('switch', { name: 'Saldo negativo' })).toBeChecked()
      expect(field()).toHaveStyle({ color: 'var(--ff-expense)' })
    })

    it('deve alternar o sinal pelo interruptor (teclado do celular não tem menos)', async () => {
      render(<Harness initial={734.8} />)
      const user = userEvent.setup()
      const toggle = screen.getByRole('switch', { name: 'Saldo negativo' })

      expect(toggle).not.toBeChecked()
      await user.click(toggle)
      expect(field()).toHaveValue('-734,80')
      expect(toggle).toBeChecked()
      expect(onValue).toHaveBeenLastCalledWith(-734.8)

      await user.click(toggle)
      expect(field()).toHaveValue('734,80')
      expect(toggle).not.toBeChecked()
      expect(onValue).toHaveBeenLastCalledWith(734.8)
    })

    it('deve alternar o sinal do zero sem criar -0 (ao sair vira 0,00)', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(screen.getByRole('switch', { name: 'Saldo negativo' }))
      expect(field()).toHaveValue('-0,00')
      expect(onValue).toHaveBeenLastCalledWith(0)
      expect(Object.is(onValue.mock.lastCall?.[0], -0)).toBe(false)

      await user.click(field())
      await user.tab()
      expect(field()).toHaveValue('0,00')
    })

    it('dois menos voltam a ser positivo', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('--5')

      expect(field()).toHaveValue('5')
    })

    it('não deve mostrar o interruptor nem aceitar o menos quando allowNegative é falso', async () => {
      render(<Harness allowNegative={false} />)
      const user = userEvent.setup()

      expect(screen.queryByRole('switch')).not.toBeInTheDocument()
      await user.click(field())
      await user.keyboard('-5')

      expect(field()).toHaveValue('5')
    })
  })

  describe('valor vindo de fora', () => {
    it('deve reescrever o campo quando o valor muda por fora (ex.: desfazer)', async () => {
      render(<Harness initial={10} />)
      const user = userEvent.setup()

      expect(field()).toHaveValue('10,00')
      await user.click(screen.getByRole('button', { name: 'definir de fora' }))

      expect(field()).toHaveValue('-250,50')
      expect(screen.getByRole('switch', { name: 'Saldo negativo' })).toBeChecked()
    })

    it('não deve reformatar o que a pessoa está digitando', async () => {
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('12,')

      expect(field()).toHaveValue('12,')
    })
  })

  describe('idiomas', () => {
    it('en-US: milhar com vírgula e decimal com ponto', async () => {
      locale.language = 'en-US'
      render(<Harness />)
      const user = userEvent.setup()

      expect(field()).toHaveAttribute('placeholder', '0.00')
      await user.click(field())
      await user.keyboard('3617.39')

      expect(field()).toHaveValue('3,617.39')
      expect(onValue).toHaveBeenLastCalledWith(3617.39)
    })

    it('fr-FR: milhar com espaço e decimal com vírgula', async () => {
      locale.language = 'fr-FR'
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('3617,39')

      expect(field()).toHaveValue('3 617,39')
      expect(onValue).toHaveBeenLastCalledWith(3617.39)
    })

    it('es-ES: milhar com ponto e decimal com vírgula', async () => {
      locale.language = 'es-ES'
      render(<Harness />)
      const user = userEvent.setup()

      await user.click(field())
      await user.keyboard('3617,39')

      expect(field()).toHaveValue('3.617,39')
    })

    it('deve reformatar o campo quando o idioma muda', () => {
      const { rerender } = render(<Harness initial={3617.39} />)
      expect(field()).toHaveValue('3.617,39')

      locale.language = 'en-US'
      rerender(<Harness initial={3617.39} />)

      expect(field()).toHaveValue('3,617.39')
    })
  })

  it('deve desabilitar o campo e o interruptor', () => {
    render(
      <MoneyInput id="x" label="Valor" negativeLabel="Negativo" value={5} onChange={vi.fn()} disabled />,
    )

    expect(screen.getByLabelText('Valor')).toBeDisabled()
    expect(screen.getByRole('switch')).toBeDisabled()
  })

  it('deve selecionar o conteúdo ao receber o foco', async () => {
    render(<Harness initial={3617.39} />)

    fireEvent.focus(field())

    await waitFor(() => {
      expect(field().selectionStart).toBe(0)
      expect(field().selectionEnd).toBe(8)
    })
  })
})
