import { getNumberSeparators } from './format'

// ── Entrada de valores monetários ─────────────────────────────────────────────
// Funções puras usadas pelo MoneyInput: formatam o texto enquanto a pessoa digita,
// completam os centavos ao sair do campo e entendem textos colados.

/** Máximo de dígitos antes da vírgula (o limite da API é 9.999.999.999.999,99) */
export const MONEY_MAX_INTEGER_DIGITS = 13
export const MONEY_DECIMAL_DIGITS     = 2

export interface MoneyFormat {
  /** Separador decimal do idioma */
  dec:  string
  /** Separador de milhar do idioma */
  thou: string
  /**
   * Tecla que vira separador decimal quando digitada (o ponto do teclado numérico em
   * idiomas que usam vírgula). Nulo quando o idioma já usa o ponto como decimal.
   */
  alt:  string | null
}

export interface FormattedMoney {
  text:  string
  /** Posição do cursor no novo texto */
  caret: number
  neg:   boolean
}

export function getMoneyFormat(language: string): MoneyFormat {
  const { decimal, thousand } = getNumberSeparators(language)
  return { dec: decimal, thou: thousand, alt: decimal === ',' ? '.' : null }
}

interface Token {
  c:       string
  before:  boolean
  isDec:   boolean
  isSep?:  boolean
}

/**
 * Formata o texto do campo enquanto a pessoa digita.
 *
 * Mantém só dígitos, um separador decimal e o sinal de menos (cada "-" digitado alterna o sinal),
 * coloca os separadores de milhar no lugar certo, limita a 13 dígitos inteiros e 2 decimais
 * e devolve onde o cursor deve ficar para não pular durante a edição.
 *
 * @param raw   texto atual do input (já com o que foi digitado)
 * @param caret posição do cursor logo após a digitação
 * @param typed caractere recém digitado (null quando não foi uma tecla única, como colar)
 */
export function formatMoney(raw: string, caret: number, cfg: MoneyFormat, typed: string | null): FormattedMoney {
  let neg     = false
  let decSeen = false
  const tokens: Token[] = []

  for (let i = 0; i < raw.length; i++) {
    const c      = raw.charAt(i)
    const before = i < caret

    if (c === '-' || c === '−') { neg = !neg; continue }

    if (c >= '0' && c <= '9') {
      tokens.push({ c, before, isDec: decSeen })
      continue
    }

    const isTypedAlt = cfg.alt !== null && typed === cfg.alt && c === cfg.alt && i === caret - 1
    if ((c === cfg.dec || isTypedAlt) && !decSeen) {
      decSeen = true
      tokens.push({ c: cfg.dec, before, isDec: true, isSep: true })
    }
  }

  let ints     = tokens.filter(t => !t.isDec && !t.isSep)
  const decs   = tokens.filter(t => t.isDec && !t.isSep).slice(0, MONEY_DECIMAL_DIGITS)
  const sepTok = tokens.find(t => t.isSep)

  while (ints.length > 1 && ints[0].c === '0') ints.shift()
  if (ints.length > MONEY_MAX_INTEGER_DIGITS) ints = ints.slice(0, MONEY_MAX_INTEGER_DIGITS)
  if (ints.length === 0 && sepTok) ints = [{ c: '0', before: false, isDec: false }]

  const out: { c: string; t: Token | null }[] = []
  if (neg) out.push({ c: '-', t: null })

  ints.forEach((t, k) => {
    if (k > 0 && (ints.length - k) % 3 === 0) out.push({ c: cfg.thou, t: null })
    out.push({ c: t.c, t })
  })
  if (sepTok) out.push({ c: cfg.dec, t: sepTok })
  decs.forEach(t => out.push({ c: t.c, t }))

  let pos = neg ? 1 : 0
  out.forEach((o, j) => { if (o.t?.before) pos = j + 1 })

  return { text: out.map(o => o.c).join(''), caret: pos, neg }
}

/**
 * Ao sair do campo: completa os centavos. Vazio vira 0,00 e "-0,00" vira 0,00.
 *
 * Exemplos (pt-BR): '' → '0,00'  ·  '12' → '12,00'  ·  '12,5' → '12,50'  ·  '-0,00' → '0,00'
 */
export function padMoney(text: string, cfg: MoneyFormat): string {
  const neg  = text.charAt(0) === '-'
  let body   = neg ? text.slice(1) : text

  if (body === '') return `0${cfg.dec}00`

  const k = body.indexOf(cfg.dec)
  if (k === -1) {
    body += `${cfg.dec}00`
  } else {
    const decimals = body.length - k - 1
    if (decimals === 0) body += '00'
    else if (decimals === 1) body += '0'
  }

  return neg && /[1-9]/.test(body) ? `-${body}` : body
}

/**
 * Entende um texto colado e devolve o texto com o separador decimal do idioma.
 *
 * Exemplos (pt-BR): 'R$ 3.617,39' → '3617,39'  ·  '3617.39' → '3617,39'  ·  '3,617.39' → '3617,39'
 *                    '1.234' → '1234' (ponto com 3 dígitos depois é milhar)  ·  '-5,5' → '-5,5'
 */
export function parsePastedMoney(pasted: string, cfg: MoneyFormat): string {
  let s = pasted.replace(/[^\d.,\-−]/g, '')
  const neg = /[-−]/.test(s)
  s = s.replace(/[-−]/g, '')

  const sepIdx = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','))
  let result: string

  if (sepIdx === -1) {
    result = s
  } else {
    const ch        = s.charAt(sepIdx)
    const repeated  = s.split(ch).length - 1
    const after     = s.length - sepIdx - 1
    const otherKind = ch === '.' ? ',' : '.'

    let isDecimal: boolean
    if (s.includes(otherKind))  isDecimal = true            // os dois tipos: o último é o decimal
    else if (repeated > 1)      isDecimal = false           // repetido: milhar
    else                        isDecimal = ch === cfg.dec ? true : after !== 3

    result = isDecimal
      ? s.slice(0, sepIdx).replace(/[.,]/g, '') + cfg.dec + s.slice(sepIdx + 1).replace(/[.,]/g, '')
      : s.replace(/[.,]/g, '')
  }

  return (neg ? '-' : '') + result
}

/** Texto do campo → número. Vazio, "-" e "-0" valem 0. */
export function parseMoneyText(text: string, cfg: MoneyFormat): number {
  const neg    = text.includes('-')
  const digits = text.split(cfg.thou).join('').replace(cfg.dec, '.').replace(/[^\d.]/g, '')
  if (digits === '' || digits === '.') return 0

  const value = Number(digits)
  return neg && value !== 0 ? -value : value
}

/** Número → texto do campo, sempre com dois decimais: 3617.39 → '3.617,39'  ·  -5 → '-5,00' */
export function formatMoneyValue(value: number, cfg: MoneyFormat): string {
  const abs = Math.abs(value)
  const [int, dec = ''] = abs.toFixed(MONEY_DECIMAL_DIGITS).split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, cfg.thou)
  const body    = `${grouped}${cfg.dec}${dec}`

  return value < 0 && abs >= 0.005 ? `-${body}` : body
}
