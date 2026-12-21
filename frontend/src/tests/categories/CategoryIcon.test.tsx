import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import CategoryIcon from '@/features/categories/components/CategoryIcon'
import { CATEGORY_ICON_CHOICES } from '@/features/categories/lib/categoryIconChoices'

describe('CategoryIcon', () => {
  it('deve desenhar o ícone Lucide das categorias padrão, inclusive o avião de "Viagem" e a seta de "Reembolsos"', () => {
    for (const icon of ['utensils', 'gamepad-2', 'plane', 'undo-2', 'arrow-left-right']) {
      const { container, unmount } = render(<CategoryIcon icon={icon} color="#0ea5e9" />)

      expect(container.querySelector('svg')).not.toBeNull()
      expect(container).not.toHaveTextContent(icon)

      unmount()
    }
  })

  it('deve desenhar todos os ícones que o admin pode escolher, em vez de mostrar o nome como texto', () => {
    for (const icon of CATEGORY_ICON_CHOICES) {
      const { container, unmount } = render(<CategoryIcon icon={icon} color="#0ea5e9" />)

      expect(container.querySelector('svg'), `ícone "${icon}" sem desenho`).not.toBeNull()
      expect(container, `ícone "${icon}" apareceu como texto`).not.toHaveTextContent(icon)

      unmount()
    }
  })

  it('não repete ícones na lista de escolha do admin', () => {
    expect(new Set(CATEGORY_ICON_CHOICES).size).toBe(CATEGORY_ICON_CHOICES.length)
  })

  it('deve usar a cor recebida no ícone', () => {
    const { container } = render(<CategoryIcon icon="plane" color="rgb(14, 165, 233)" size={24} />)

    expect(container.querySelector('svg')).toHaveStyle({ color: 'rgb(14, 165, 233)' })
  })

  it('deve mostrar como texto o que não é um ícone conhecido (emoji)', () => {
    const { container } = render(<CategoryIcon icon="🏷️" color="#6366f1" />)

    expect(container.querySelector('svg')).toBeNull()
    expect(container).toHaveTextContent('🏷️')
  })
})
