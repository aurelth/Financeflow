import { describe, it, expect } from 'vitest'
import {
  capitalizeFirst,
  formatMonthYear,
  formatMonthYearInSentence,
  getNativeCurrencySymbol,
  getNumberSeparators,
} from '@/lib/format'

describe('capitalizeFirst', () => {
  it('deve pôr só a primeira letra em maiúscula, sem mexer no resto', () => {
    expect(capitalizeFirst('dezembro de 2026', 'pt-BR')).toBe('Dezembro de 2026')
  })

  it('não deve capitalizar cada palavra (diferente do CSS capitalize)', () => {
    expect(capitalizeFirst('segunda-feira, 8 de dezembro', 'pt-BR')).toBe('Segunda-feira, 8 de dezembro')
  })

  it('deve manter o texto que já começa em maiúscula', () => {
    expect(capitalizeFirst('Dezembro de 2026', 'pt-BR')).toBe('Dezembro de 2026')
  })

  it('deve devolver o texto vazio como veio', () => {
    expect(capitalizeFirst('', 'pt-BR')).toBe('')
  })

  it('deve manter o que não é letra no início', () => {
    expect(capitalizeFirst('2026 é o ano', 'pt-BR')).toBe('2026 é o ano')
  })

  it('deve aceitar idioma desconhecido, caindo no padrão', () => {
    expect(capitalizeFirst('mars 2026', 'xx-XX')).toBe('Mars 2026')
  })

  it('deve respeitar a primeira letra acentuada', () => {
    expect(capitalizeFirst('évora', 'fr-FR')).toBe('Évora')
  })
})

describe('formatMonthYear (sozinho ou no início de frase)', () => {
  it.each([
    ['pt-BR', 12, 2026, 'Dezembro de 2026'],
    ['pt-BR', 3, 2026, 'Março de 2026'],
    ['en-US', 12, 2026, 'December 2026'],
    ['es-ES', 12, 2026, 'Diciembre de 2026'],
    ['fr-FR', 12, 2026, 'Décembre 2026'],
  ])('%s, mês %i/%i → %s', (language, month, year, expected) => {
    expect(formatMonthYear(month, year, language)).toBe(expected)
  })

  it('não deve capitalizar a preposição "de"', () => {
    expect(formatMonthYear(12, 2026, 'pt-BR')).not.toContain(' De ')
  })
})

describe('formatMonthYearInSentence (no meio de uma frase)', () => {
  it.each([
    ['pt-BR', 12, 2026, 'dezembro de 2026'],
    ['es-ES', 12, 2026, 'diciembre de 2026'],
    ['fr-FR', 12, 2026, 'décembre 2026'],
  ])('%s, mês %i/%i → %s', (language, month, year, expected) => {
    expect(formatMonthYearInSentence(month, year, language)).toBe(expected)
  })

  it('deve manter o mês em inglês com inicial maiúscula (regra do idioma)', () => {
    expect(formatMonthYearInSentence(12, 2026, 'en-US')).toBe('December 2026')
  })
})

describe('getNumberSeparators', () => {
  it.each([
    ['pt-BR', ',', '.'],
    ['en-US', '.', ','],
    ['es-ES', ',', '.'],
    ['fr-FR', ',', ' '],
  ])('%s → decimal "%s" e milhar "%s"', (language, decimal, thousand) => {
    expect(getNumberSeparators(language)).toEqual({ decimal, thousand })
  })

  it('deve usar os separadores de en-US para idioma desconhecido', () => {
    expect(getNumberSeparators('xx-XX')).toEqual({ decimal: '.', thousand: ',' })
  })
})

describe('getNativeCurrencySymbol', () => {
  it.each([
    ['BRL', 'R$'],
    ['USD', '$'],
    ['EUR', '€'],
    ['GBP', '£'],
    ['brl', 'R$'],
  ])('%s → %s', (currency, symbol) => {
    expect(getNativeCurrencySymbol(currency)).toBe(symbol)
  })
})
