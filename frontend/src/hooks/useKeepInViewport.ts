import { useLayoutEffect } from 'react'

/** Distância mínima entre o popover e a borda da janela (a mesma do collisionPadding dos popovers). */
export const VIEWPORT_PADDING = 12

/**
 * Quantos pixels, na vertical, um elemento precisa descer (positivo) ou subir (negativo) para ficar
 * inteiro dentro da janela, respeitando a margem. Zero quando já cabe ou quando não há layout (jsdom).
 * Se ele for maior que a janela, alinha ao topo: o excedente rola dentro dele (ver max-height do PopoverContent).
 */
export function computeViewportShift(
  top: number,
  height: number,
  viewportHeight: number,
  padding: number = VIEWPORT_PADDING,
): number {
  if (height <= 0 || viewportHeight <= 0) return 0

  const maxBottom = viewportHeight - padding
  if (height >= viewportHeight - padding * 2) return padding - top
  if (top < padding) return padding - top
  if (top + height > maxBottom) return maxBottom - (top + height)
  return 0
}

/** Aplica (ou, com 0, remove) o deslocamento vertical. Fica fora do hook: é uma escrita direta no DOM do popover. */
function applyShift(element: HTMLElement, shift: number) {
  element.style.translate = shift === 0 ? '' : `0px ${shift}px`
}

/**
 * Mantém um popover do Radix inteiro dentro da janela.
 *
 * O Radix escolhe acima ou abaixo do gatilho e só desloca o popover para os lados. Quando não cabe em nenhum dos
 * dois (janela baixa, campo no fim de um modal), ele fica no lado com mais espaço e o excedente é cortado.
 * Aqui o conteúdo é deslocado na vertical, por cima do campo, só o suficiente para caber: usa a propriedade
 * `translate`, que se soma ao `transform` das animações e do próprio Radix sem conflito.
 *
 * Recalcula quando o Radix reposiciona (rolagem, redimensionamento, troca de lado) e quando o conteúdo muda de altura.
 * Recebe o nó (e não um ref) porque o conteúdo do popover só existe enquanto ele está aberto.
 */
export function useKeepInViewport(node: HTMLElement | null, padding: number = VIEWPORT_PADDING) {
  useLayoutEffect(() => {
    if (!node) return

    // O Radix posiciona o conteúdo por um wrapper com transform; o wrapper nunca recebe o nosso deslocamento
    const wrapper = node.parentElement
    if (!wrapper?.hasAttribute('data-radix-popper-content-wrapper')) return

    const content = node
    let shift = 0

    function update() {
      // Até o Radix calcular a posição, o wrapper fica fora da tela (translate(0, -200%)): não há o que medir
      if (wrapper!.style.transform.includes('-200%')) return

      const top  = wrapper!.getBoundingClientRect().top
      const next = Math.round(computeViewportShift(top, content.offsetHeight, window.innerHeight, padding))
      if (next === shift) return

      shift = next
      applyShift(content, next)
    }

    update()

    const mutations = new MutationObserver(update)
    mutations.observe(wrapper, { attributes: true, attributeFilter: ['style'] })

    const resizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    resizes?.observe(content)

    window.addEventListener('resize', update)

    return () => {
      mutations.disconnect()
      resizes?.disconnect()
      window.removeEventListener('resize', update)
      applyShift(content, 0)
    }
  }, [node, padding])
}
