import { describe, it, expect, afterEach, vi } from 'vitest'
import { createRef } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DatePicker from '@/components/ui/DatePicker'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

const originalHeight = window.innerHeight

/**
 * O jsdom não faz layout. Aqui o navegador é simulado: o wrapper do Radix está em `top` e o conteúdo
 * do popover tem `height` de altura, numa janela de `viewport` px.
 */
function simulateLayout({ top, height, viewport = 712 }: { top: number; height: number; viewport?: number }) {
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: viewport })

  const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const isWrapper = this.hasAttribute('data-radix-popper-content-wrapper')
    return { top: isWrapper ? top : 0, bottom: isWrapper ? top + height : 0, left: 0, right: 300, width: 300, height: isWrapper ? height : 0, x: 0, y: isWrapper ? top : 0, toJSON: () => ({}) }
  })
  const offsetHeight = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.getAttribute('data-slot') === 'popover-content' ? height : 0
  })
  return { rect, offsetHeight }
}

afterEach(() => {
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: originalHeight })
  vi.restoreAllMocks()
})

describe('DatePicker — calendário inteiro dentro da janela', () => {
  async function openCalendar() {
    const user = userEvent.setup()
    render(<DatePicker value="2026-10-15" onChange={vi.fn()} aria-label="Saldo válido desde" />)
    await user.click(screen.getByRole('button', { name: 'Saldo válido desde' }))
    return screen.findByRole('dialog')
  }

  it('desce o calendário quando o topo ficaria cortado (campo no fim do modal "Nova conta")', async () => {
    simulateLayout({ top: -38, height: 376 })

    const calendar = await openCalendar()

    await waitFor(() => expect(calendar.style.translate).toBe('0px 50px'))
  })

  it('sobe o calendário quando a base ficaria cortada', async () => {
    simulateLayout({ top: 424, height: 376 })

    const calendar = await openCalendar()

    await waitFor(() => expect(calendar.style.translate).toBe('0px -100px'))
  })

  it('não mexe no calendário quando ele cabe', async () => {
    simulateLayout({ top: 150, height: 376 })

    const calendar = await openCalendar()

    // espera o Radix terminar de posicionar e confere que nada foi deslocado
    await waitFor(() => expect(calendar.parentElement?.style.transform).not.toContain('-200%'))
    expect(calendar.style.translate).toBe('')
  })

  it('abre normalmente em ambiente sem layout (sem deslocamento)', async () => {
    const calendar = await openCalendar()

    expect(calendar).toBeInTheDocument()
    expect(calendar.style.translate).toBe('')
  })
})

describe('PopoverContent', () => {
  it('limita a altura à da janela e rola o excedente, em vez de cortar', async () => {
    const user = userEvent.setup()
    render(
      <Popover>
        <PopoverTrigger>abrir</PopoverTrigger>
        <PopoverContent>conteúdo</PopoverContent>
      </Popover>,
    )

    await user.click(screen.getByRole('button', { name: 'abrir' }))
    const content = await screen.findByText('conteúdo')

    expect(content).toHaveClass('overflow-y-auto')
    expect(content.className).toContain('max-h-[calc(100dvh-24px)]')
  })

  it('continua entregando o ref de quem usa o PopoverContent', async () => {
    const user = userEvent.setup()
    const ref = createRef<HTMLDivElement>()
    render(
      <Popover>
        <PopoverTrigger>abrir</PopoverTrigger>
        <PopoverContent ref={ref}>conteúdo</PopoverContent>
      </Popover>,
    )

    await user.click(screen.getByRole('button', { name: 'abrir' }))
    const content = await screen.findByText('conteúdo')

    expect(ref.current).toBe(content)
  })

  it('aceita ref em forma de função', async () => {
    const user = userEvent.setup()
    const received: Array<HTMLDivElement | null> = []
    render(
      <Popover>
        <PopoverTrigger>abrir</PopoverTrigger>
        <PopoverContent ref={el => { received.push(el) }}>conteúdo</PopoverContent>
      </Popover>,
    )

    await user.click(screen.getByRole('button', { name: 'abrir' }))
    const content = await screen.findByText('conteúdo')

    expect(received).toContain(content)
  })

  it('deixa quem usa trocar a altura máxima pelo próprio className', async () => {
    const user = userEvent.setup()
    render(
      <Popover>
        <PopoverTrigger>abrir</PopoverTrigger>
        <PopoverContent className="max-h-40">conteúdo</PopoverContent>
      </Popover>,
    )

    await user.click(screen.getByRole('button', { name: 'abrir' }))
    const content = await screen.findByText('conteúdo')

    expect(content).toHaveClass('max-h-40')
    expect(content.className).not.toContain('max-h-[calc(100dvh-24px)]')
  })
})
