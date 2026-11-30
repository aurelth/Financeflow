import { useEffect, type ReactNode } from 'react'
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes'

export const THEME_STORAGE_KEY = 'ff-theme'

// Cor da barra do navegador/PWA acompanha o fundo do tema resolvido (claro/escuro/sistema) e a paleta ativa
const FALLBACK_THEME_COLOR = { light: '#f1f2f8', dark: '#20233a' } as const

function ThemeColorMeta() {
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.appendChild(meta)
    }
    const target = meta
    const dark = resolvedTheme === 'dark'
    // Espera o next-themes aplicar a classe .dark no <html> antes de ler o token de fundo.
    const frame = requestAnimationFrame(() => {
      const base = getComputedStyle(document.documentElement).getPropertyValue('--ff-bg-base').trim()
      target.content = base || (dark ? FALLBACK_THEME_COLOR.dark : FALLBACK_THEME_COLOR.light)
    })
    return () => cancelAnimationFrame(frame)
  }, [resolvedTheme])

  return null
}

// Tema claro é o padrão; "sistema" segue a preferência do aparelho.
// A classe .dark no <html> ativa os tokens escuros (ver index.css).
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      storageKey={THEME_STORAGE_KEY}
      disableTransitionOnChange
    >
      <ThemeColorMeta />
      {children}
    </NextThemesProvider>
  )
}
