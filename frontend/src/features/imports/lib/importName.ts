import type { BankImportDto } from '../types/imports.types'

/** Tamanho máximo do nome que o usuário dá à importação (o mesmo limite do back-end). */
export const IMPORT_NAME_MAX_LENGTH = 120

type NamedImport = Pick<BankImportDto, 'fileName' | 'bankName' | 'customName' | 'statementStart' | 'statementEnd'>

/**
 * '2026-10-01T00:00:00' → "01/10/26" (pt-BR), "10/01/26" (en-US). Lê só a data do texto e formata em UTC,
 * para o fuso do navegador nunca puxar o dia para trás.
 */
export function formatShortDate(value: string, language: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return null

  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  if (Number.isNaN(date.getTime())) return null

  return new Intl.DateTimeFormat(language, {
    day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'UTC',
  }).format(date)
}

/** "01/10/26 - 31/10/26", ou nulo quando o arquivo não informa o período inteiro. */
export function statementPeriod(item: NamedImport, language: string): string | null {
  if (!item.statementStart || !item.statementEnd) return null

  const start = formatShortDate(item.statementStart, language)
  const end = formatShortDate(item.statementEnd, language)

  return start && end ? `${start} - ${end}` : null
}

/**
 * Nome padrão: "Nubank Extrato 01/10/26 - 31/10/26". Sem banco fica "Extrato 01/10/26 - 31/10/26" e,
 * sem banco nem período (CSV, por exemplo), o nome do arquivo enviado.
 */
export function defaultImportName(item: NamedImport, statementLabel: string, language: string): string {
  const bank = item.bankName?.trim()
  const period = statementPeriod(item, language)

  if (!bank && !period) return item.fileName

  return [bank, statementLabel, period].filter(Boolean).join(' ')
}

/** O nome que o usuário deu ou, sem ele, o padrão. */
export function importDisplayName(item: NamedImport, statementLabel: string, language: string): string {
  return item.customName?.trim() || defaultImportName(item, statementLabel, language)
}
