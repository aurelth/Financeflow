import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { computeViewportShift, useKeepInViewport, VIEWPORT_PADDING } from '@/hooks/useKeepInViewport'

describe('computeViewportShift', () => {
  const VIEWPORT = 712

  it('não desloca quando cabe inteiro na janela', () => {
    expect(computeViewportShift(100, 376, VIEWPORT)).toBe(0)
  })

  it('não desloca quando encosta exatamente nas margens', () => {
    expect(computeViewportShift(VIEWPORT_PADDING, 376, VIEWPORT)).toBe(0)
    expect(computeViewportShift(VIEWPORT - VIEWPORT_PADDING - 376, 376, VIEWPORT)).toBe(0)
  })

  it('desce o suficiente quando o topo está cortado (caso do calendário de "Nova conta")', () => {
    // topo a 38 px acima da janela: precisa descer 38 + margem
    expect(computeViewportShift(-38, 376, VIEWPORT)).toBe(38 + VIEWPORT_PADDING)
  })

  it('desce até a margem quando o topo fica mais perto da borda que o permitido', () => {
    expect(computeViewportShift(1, 376, VIEWPORT)).toBe(VIEWPORT_PADDING - 1)
  })

  it('sobe o suficiente quando a base está cortada', () => {
    // base em 800 numa janela de 712: precisa subir 88 + margem
    expect(computeViewportShift(424, 376, VIEWPORT)).toBe(-(800 - VIEWPORT + VIEWPORT_PADDING))
  })

  it('alinha ao topo quando é mais alto que a janela (o excedente rola dentro do popover)', () => {
    expect(computeViewportShift(-100, 900, VIEWPORT)).toBe(VIEWPORT_PADDING + 100)
    expect(computeViewportShift(300, 900, VIEWPORT)).toBe(VIEWPORT_PADDING - 300)
  })

  it('não desloca quando não há layout (jsdom: altura 0)', () => {
    expect(computeViewportShift(0, 0, VIEWPORT)).toBe(0)
    expect(computeViewportShift(-50, 0, VIEWPORT)).toBe(0)
    expect(computeViewportShift(0, 376, 0)).toBe(0)
  })

  it('respeita uma margem personalizada', () => {
    expect(computeViewportShift(0, 100, VIEWPORT, 20)).toBe(20)
    expect(computeViewportShift(650, 100, VIEWPORT, 20)).toBe(-(750 - (VIEWPORT - 20)))
  })
})

describe('useKeepInViewport', () => {
  const originalHeight = window.innerHeight
  const nodes: HTMLElement[] = []

  /** Monta o par wrapper (do Radix) + conteúdo, com a posição e a altura que o navegador mediria. */
  function mountPopover({ top, height, transform = 'translate(120px, 380px)', radixWrapper = true }: {
    top: number
    height: number
    transform?: string
    radixWrapper?: boolean
  }) {
    const wrapper = document.createElement('div')
    if (radixWrapper) wrapper.setAttribute('data-radix-popper-content-wrapper', '')
    wrapper.style.transform = transform
    const content = document.createElement('div')
    wrapper.appendChild(content)
    document.body.appendChild(wrapper)
    nodes.push(wrapper)

    vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue({ top, bottom: top + height, left: 0, right: 300, width: 300, height, x: 0, y: top, toJSON: () => ({}) })
    Object.defineProperty(content, 'offsetHeight', { configurable: true, value: height })
    return { wrapper, content }
  }

  function setViewportHeight(height: number) {
    Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: height })
  }

  afterEach(() => {
    nodes.splice(0).forEach(n => n.remove())
    setViewportHeight(originalHeight)
    vi.restoreAllMocks()
  })

  it('desloca o conteúdo para baixo quando o topo está cortado', () => {
    setViewportHeight(712)
    const { content } = mountPopover({ top: -38, height: 376 })

    renderHook(() => useKeepInViewport(content))

    expect(content.style.translate).toBe('0px 50px')
  })

  it('desloca o conteúdo para cima quando a base está cortada', () => {
    setViewportHeight(712)
    const { content } = mountPopover({ top: 424, height: 376 })

    renderHook(() => useKeepInViewport(content))

    expect(content.style.translate).toBe(`0px ${-(800 - 712 + VIEWPORT_PADDING)}px`)
  })

  it('não mexe no conteúdo quando ele já cabe na janela', () => {
    setViewportHeight(712)
    const { content } = mountPopover({ top: 100, height: 376 })

    renderHook(() => useKeepInViewport(content))

    expect(content.style.translate).toBe('')
  })

  it('espera o Radix posicionar o conteúdo (wrapper ainda fora da tela com translate -200%)', () => {
    setViewportHeight(712)
    const { content } = mountPopover({ top: -500, height: 376, transform: 'translate(0, -200%)' })

    renderHook(() => useKeepInViewport(content))

    expect(content.style.translate).toBe('')
  })

  it('recalcula quando o Radix reposiciona o wrapper', async () => {
    setViewportHeight(712)
    const { wrapper, content } = mountPopover({ top: -500, height: 376, transform: 'translate(0, -200%)' })
    renderHook(() => useKeepInViewport(content))
    expect(content.style.translate).toBe('')

    // O Radix termina o cálculo: o wrapper sai de -200% e o topo real é medido
    vi.mocked(wrapper.getBoundingClientRect).mockReturnValue({ top: -20, bottom: 356, left: 0, right: 300, width: 300, height: 376, x: 0, y: -20, toJSON: () => ({}) })
    wrapper.style.transform = 'translate(120px, -20px)'

    await waitFor(() => expect(content.style.translate).toBe('0px 32px'))
  })

  it('recalcula quando a janela é redimensionada', () => {
    setViewportHeight(900)
    const { content } = mountPopover({ top: 400, height: 376 })
    renderHook(() => useKeepInViewport(content))
    expect(content.style.translate).toBe('')

    setViewportHeight(712)
    window.dispatchEvent(new Event('resize'))

    expect(content.style.translate).toBe(`0px ${-(776 - 712 + VIEWPORT_PADDING)}px`)
  })

  it('volta ao normal quando a janela volta a comportar o conteúdo', () => {
    setViewportHeight(712)
    const { wrapper, content } = mountPopover({ top: -38, height: 376 })
    renderHook(() => useKeepInViewport(content))
    expect(content.style.translate).not.toBe('')

    vi.mocked(wrapper.getBoundingClientRect).mockReturnValue({ top: 150, bottom: 526, left: 0, right: 300, width: 300, height: 376, x: 0, y: 150, toJSON: () => ({}) })
    window.dispatchEvent(new Event('resize'))

    expect(content.style.translate).toBe('')
  })

  it('limpa o deslocamento ao desmontar', () => {
    setViewportHeight(712)
    const { content } = mountPopover({ top: -38, height: 376 })
    const { unmount } = renderHook(() => useKeepInViewport(content))
    expect(content.style.translate).not.toBe('')

    unmount()

    expect(content.style.translate).toBe('')
  })

  it('não faz nada quando o nó ainda não existe', () => {
    expect(() => renderHook(() => useKeepInViewport(null))).not.toThrow()
  })

  it('ignora conteúdo que não está dentro de um wrapper do Radix', () => {
    setViewportHeight(712)
    const { content } = mountPopover({ top: -38, height: 376, radixWrapper: false })

    renderHook(() => useKeepInViewport(content))

    expect(content.style.translate).toBe('')
  })

  it('não desloca em ambiente sem layout (jsdom)', () => {
    const { content } = mountPopover({ top: 0, height: 0 })

    renderHook(() => useKeepInViewport(content))

    expect(content.style.translate).toBe('')
  })
})
