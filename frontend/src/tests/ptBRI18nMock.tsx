import React from 'react'
import { vi } from 'vitest'

// Mock do react-i18next que resolve as chaves com os textos reais de pt-BR (todos os namespaces),
// incluindo interpolação e plural, para os testes afirmarem sobre o texto que o usuário vê.
// Uso: vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)
const files = import.meta.glob('../locales/pt-BR/*.json', { eager: true, import: 'default' }) as Record<
  string,
  Record<string, unknown>
>

const resources: Record<string, Record<string, unknown>> = {}
for (const [path, json] of Object.entries(files)) {
  resources[path.split('/').pop()!.replace('.json', '')] = json
}

function lookup(ns: string, path: string[]): unknown {
  return path.reduce<unknown>(
    (node, part) => (node as Record<string, unknown> | undefined)?.[part],
    resources[ns],
  )
}

export function createT(defaultNs: string | string[] = 'common') {
  const namespaces = Array.isArray(defaultNs) ? defaultNs : [defaultNs]

  return function t(key: string, options?: Record<string, unknown> | string): string {
    const opts = typeof options === 'object' ? options : undefined
    const explicit = key.includes(':') ? key.split(':') : null
    const bare = explicit ? explicit[1] : key
    const candidates: Array<[string, string]> = explicit
      ? [[explicit[0], explicit[1]]]
      : namespaces.map(ns => [ns, key])

    for (const [ns, k] of candidates) {
      const path = k.split('.')
      let value = lookup(ns, path)

      if (value === undefined && typeof opts?.count === 'number') {
        const suffix = opts.count === 1 ? '_one' : '_other'
        value = lookup(ns, [...path.slice(0, -1), `${path[path.length - 1]}${suffix}`])
      }

      if (opts?.returnObjects && value !== undefined) return value as unknown as string

      if (typeof value === 'string') {
        return value.replace(/\{\{(\w+)\}\}/g, (_, name) => String(opts?.[name] ?? ''))
      }
    }

    return bare
  }
}

export const ptBRI18nMock = {
  useTranslation: (ns?: string | string[]) => ({
    t: createT(ns ?? 'common'),
    i18n: { language: 'pt-BR', changeLanguage: vi.fn() },
  }),
  Trans: ({
    children,
    i18nKey,
    ns,
    t: tProp,
    values,
    components,
  }: {
    children?: React.ReactNode
    i18nKey?: string
    ns?: string
    t?: (key: string, options?: Record<string, unknown>) => string
    values?: Record<string, unknown>
    components?: Record<string, React.ReactElement>
  }) => {
    if (!i18nKey) return <>{children}</>
    const translate = tProp ?? createT(ns ?? 'common')
    const text = translate(i18nKey, values)
    // Converte <tag>conteúdo</tag> nos elementos informados em `components`
    const parts = text.split(/(<(\w+)>.*?<\/\2>)/g)
    const nodes: React.ReactNode[] = []
    for (let i = 0; i < parts.length; i += 3) {
      if (parts[i]) nodes.push(parts[i])
      const full = parts[i + 1]
      const tag = parts[i + 2]
      if (full && tag) {
        const inner = full.slice(tag.length + 2, -(tag.length + 3))
        const el = components?.[tag]
        nodes.push(el ? React.cloneElement(el, { key: i }, inner) : inner)
      }
    }
    return <>{nodes}</>
  },
  initReactI18next: { type: '3rdParty', init: vi.fn() },
}
