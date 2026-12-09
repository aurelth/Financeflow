import type { SupportedLanguage } from './i18n'

// ── Mapeamento de moeda para locale de formatação ─────────────────────────────
// O idioma controla os separadores, a moeda controla o símbolo
const CURRENCY_LOCALES: Record<string, string> = {
  BRL: 'pt-BR',
  USD: 'en-US',
  EUR: 'fr-FR',
  GBP: 'en-GB',
  ARS: 'es-AR',
  MXN: 'es-MX',
  CLP: 'es-CL',
  COP: 'es-CO',
}

// ── Separadores decimais por idioma ───────────────────────────────────────────
const DECIMAL_SEPARATORS: Record<SupportedLanguage, string> = {
  'pt-BR': ',',
  'en-US': '.',
  'es-ES': ',',
  'fr-FR': ',',
}

const THOUSAND_SEPARATORS: Record<SupportedLanguage, string> = {
  'pt-BR': '.',
  'en-US': ',',
  'es-ES': '.',
  'fr-FR': ' ',
}

/**
 * Separadores de número do idioma (decimal e milhar), os mesmos usados por formatCurrency.
 * Idiomas desconhecidos usam os de en-US.
 *
 * Exemplos:
 * getNumberSeparators('pt-BR') → { decimal: ',', thousand: '.' }
 * getNumberSeparators('en-US') → { decimal: '.', thousand: ',' }
 */
export function getNumberSeparators(language: SupportedLanguage | string): { decimal: string; thousand: string } {
  const lang = (language as SupportedLanguage) in DECIMAL_SEPARATORS
    ? (language as SupportedLanguage)
    : 'en-US'

  return { decimal: DECIMAL_SEPARATORS[lang], thousand: THOUSAND_SEPARATORS[lang] }
}

/**
 * Formata um valor monetário combinando:
 * - Símbolo da moeda (definido pela currency do perfil)
 * - Separadores (definidos pelo idioma escolhido)
 *
 * Exemplos:
 * formatCurrency(1500, 'en-US', 'BRL') → 'R$ 1,500.00'
 * formatCurrency(1500, 'pt-BR', 'USD') → '$ 1.500,00'
 * formatCurrency(1500, 'fr-FR', 'EUR') → '1 500,00 €'
 * formatCurrency(1500, 'pt-BR', 'BRL', 0) → 'R$ 1.500'
 */
export function formatCurrency(
  value: number,
  language: SupportedLanguage | string,
  currency: string = 'BRL',
  fractionDigits: number = 2
): string {
  const lang = (language as SupportedLanguage) in DECIMAL_SEPARATORS
    ? (language as SupportedLanguage)
    : 'en-US'

  const decimalSep  = DECIMAL_SEPARATORS[lang]
  const thousandSep = THOUSAND_SEPARATORS[lang]

  // Formata o número absoluto com as casas decimais pedidas (2 por padrão)
  const absValue   = Math.abs(value)
  const [intPart, decPart] = absValue.toFixed(fractionDigits).split('.')

  // Aplica separador de milhar
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandSep)
  const formattedNum = decPart === undefined ? formattedInt : `${formattedInt}${decimalSep}${decPart}`

  // Obtém o símbolo da moeda usando o locale nativo da moeda
  const currencyLocale = CURRENCY_LOCALES[currency.toUpperCase()] ?? 'en-US'
  const symbol = getCurrencySymbol(currency, currencyLocale)

  // Posição do símbolo — EUR e algumas moedas vão após o valor
  const symbolAfter = ['EUR', 'CHF'].includes(currency.toUpperCase())
  const signed      = value < 0 ? '-' : ''

  if (symbolAfter) {
    return `${signed}${formattedNum} ${symbol}`
  }

  return `${signed}${symbol} ${formattedNum}`
}

/**
 * Extrai apenas o símbolo da moeda sem formatação numérica
 * (também usado nos rótulos de campos: 'Valor (R$)')
 */
export function getCurrencySymbol(currency: string, locale: string): string {
  try {
    const formatted = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(0)

    // Remove o zero e espaços, mantém apenas o símbolo
    return formatted.replace(/[\d\s,.']/g, '').trim()
  } catch {
    return currency
  }
}

/**
 * Símbolo da moeda como aparece em formatCurrency (pelo locale nativo da moeda, e não pelo idioma
 * da tela): é o prefixo fixo dos campos de valor.
 *
 * Exemplos:
 * getNativeCurrencySymbol('BRL') → 'R$'
 * getNativeCurrencySymbol('USD') → '$'
 * getNativeCurrencySymbol('EUR') → '€'
 */
export function getNativeCurrencySymbol(currency: string): string {
  return getCurrencySymbol(currency, CURRENCY_LOCALES[currency.toUpperCase()] ?? 'en-US')
}

/**
 * Formata um valor monetário em milhares, para eixos de gráficos
 *
 * Exemplos:
 * formatCurrencyCompact(2500, 'pt-BR', 'BRL') → 'R$ 3k'
 * formatCurrencyCompact(2500, 'fr-FR', 'EUR') → '3k €'
 */
export function formatCurrencyCompact(
  value: number,
  _language: SupportedLanguage | string,
  currency: string = 'BRL'
): string {
  const currencyLocale = CURRENCY_LOCALES[currency.toUpperCase()] ?? 'en-US'
  const symbol = getCurrencySymbol(currency, currencyLocale)
  const num    = `${(value / 1000).toFixed(0)}k`

  return ['EUR', 'CHF'].includes(currency.toUpperCase()) ? `${num} ${symbol}` : `${symbol} ${num}`
}

/**
 * Abreviação do mês no idioma, com a inicial maiúscula e sem ponto
 *
 * Exemplos:
 * formatMonthShort(2, 'pt-BR') → 'Fev'
 * formatMonthShort(2, 'en-US') → 'Feb'
 * formatMonthShort(2, 'fr-FR') → 'Févr'
 */
export function formatMonthShort(
  month: number,
  language: SupportedLanguage | string
): string {
  const lang = (language as SupportedLanguage) in DECIMAL_SEPARATORS
    ? (language as SupportedLanguage)
    : 'en-US'

  const short = new Date(2000, month - 1, 1)
    .toLocaleString(lang, { month: 'short' })
    .replace('.', '')

  return short.charAt(0).toUpperCase() + short.slice(1)
}

/**
 * Formata uma data de acordo com o idioma
 *
 * Exemplos:
 * formatDate('2026-03-15', 'en-US') → '03/15/2026'
 * formatDate('2026-03-15', 'pt-BR') → '15/03/2026'
 * formatDate('2026-03-15', 'fr-FR') → '15/03/2026'
 */
export function formatDate(
  date: string | Date,
  language: SupportedLanguage | string
): string {
  const lang = (language as SupportedLanguage) in DECIMAL_SEPARATORS
    ? (language as SupportedLanguage)
    : 'en-US'

  const d = typeof date === 'string'
    ? new Date(`${date.includes('T') ? date : `${date}T00:00:00`}`)
    : date

  if (isNaN(d.getTime())) return '—'

  return d.toLocaleDateString(lang, {
    day:   '2-digit',
    month: '2-digit',
    year:  'numeric',
  })
}

/**
 * Formata uma data com hora
 */
export function formatDateTime(
  date: string | Date,
  language: SupportedLanguage | string
): string {
  const lang = (language as SupportedLanguage) in DECIMAL_SEPARATORS
    ? (language as SupportedLanguage)
    : 'en-US'

  const d = typeof date === 'string'
    ? new Date(`${date.includes('T') ? date : `${date}T00:00:00`}`)
    : date

  if (isNaN(d.getTime())) return '—'

  return d.toLocaleString(lang, {
    day:    '2-digit',
    month:  '2-digit',
    year:   'numeric',
    hour:   '2-digit',
    minute: '2-digit',
  })
}

/**
 * Primeira letra maiúscula, no idioma informado. O restante do texto não muda:
 * "dezembro de 2026" → "Dezembro de 2026" (e não "Dezembro De 2026", como faz o CSS `capitalize`).
 */
export function capitalizeFirst(
  text: string,
  language: SupportedLanguage | string = 'en-US'
): string {
  if (!text) return text

  const lang = (language as SupportedLanguage) in DECIMAL_SEPARATORS
    ? (language as SupportedLanguage)
    : 'en-US'

  return text.charAt(0).toLocaleUpperCase(lang) + text.slice(1)
}

/**
 * Mês/ano por extenso no meio de uma frase: o mês fica em minúscula (em português, espanhol e francês).
 *
 * Exemplos:
 * formatMonthYearInSentence(3, 2026, 'pt-BR') → 'março de 2026'
 * formatMonthYearInSentence(3, 2026, 'en-US') → 'March 2026'
 * formatMonthYearInSentence(3, 2026, 'fr-FR') → 'mars 2026'
 */
export function formatMonthYearInSentence(
  month: number,
  year: number,
  language: SupportedLanguage | string
): string {
  const lang = (language as SupportedLanguage) in DECIMAL_SEPARATORS
    ? (language as SupportedLanguage)
    : 'en-US'

  return new Date(year, month - 1).toLocaleString(lang, {
    month: 'long',
    year:  'numeric',
  })
}

/**
 * Mês/ano por extenso quando aparece sozinho (título, campo, seletor) ou abre uma frase:
 * a inicial é maiúscula. Para usar no meio de uma frase, veja formatMonthYearInSentence.
 *
 * Exemplos:
 * formatMonthYear(3, 2026, 'pt-BR') → 'Março de 2026'
 * formatMonthYear(3, 2026, 'en-US') → 'March 2026'
 * formatMonthYear(3, 2026, 'fr-FR') → 'Mars 2026'
 */
export function formatMonthYear(
  month: number,
  year: number,
  language: SupportedLanguage | string
): string {
  return capitalizeFirst(formatMonthYearInSentence(month, year, language), language)
}

/**
 * Nome do mês por extenso, com a inicial maiúscula
 *
 * Exemplos:
 * formatMonthName(3, 'pt-BR') → 'Março'
 * formatMonthName(3, 'en-US') → 'March'
 */
export function formatMonthName(
  month: number,
  language: SupportedLanguage | string
): string {
  const lang = (language as SupportedLanguage) in DECIMAL_SEPARATORS
    ? (language as SupportedLanguage)
    : 'en-US'

  const name = new Date(2000, month - 1, 1).toLocaleString(lang, { month: 'long' })
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/**
 * Formata um número simples com separadores do idioma
 */
export function formatNumber(
  value: number,
  language: SupportedLanguage | string,
  decimals: number = 2
): string {
  const lang = (language as SupportedLanguage) in DECIMAL_SEPARATORS
    ? (language as SupportedLanguage)
    : 'en-US'

  return value.toLocaleString(lang, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}