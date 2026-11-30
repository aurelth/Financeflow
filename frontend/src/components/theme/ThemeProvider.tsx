import { useEffect, type ReactNode } from 'react'
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes'

export const THEME_STORAGE_KEY = 'ff-theme'

// Cor da barra do navegador/PWA acompanha o tema resolvido (claro/escuro/sistema)
const THEME_COLOR = { light: '#f1f2f8', dark: '#20233a' } as const

function ThemeColorMeta() {
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.appendChild(meta)
    }
    meta.content = resolvedTheme === 'dark' ? THEME_COLOR.dark : THEME_COLOR.light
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
