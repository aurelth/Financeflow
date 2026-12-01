import { endOfMonth, format, parseISO } from 'date-fns'

/**
 * Período escolhido no preview da importação.
 * - all: todas as linhas do arquivo
 * - month: um único mês (key = 'yyyy-MM')
 * - range: intervalo personalizado, inclusivo (datas 'yyyy-MM-dd')
 */
export type ImportPeriod =
  | { mode: 'all' }
  | { mode: 'month'; key: string }
  | { mode: 'range'; from: string; to: string }

export interface PeriodMonth {
  /** 'yyyy-MM' */
  key:   string
  label: string
  count: number
}

export interface PeriodBounds {
  /** Menor data do arquivo, 'yyyy-MM-dd' */
  min: string
  /** Maior data do arquivo, 'yyyy-MM-dd' */
  max: string
}

const MONTH_NAMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

/** A API manda a data sem fuso ('2026-10-05T00:00:00'): o dia vem direto da string, sem converter. */
export function dayOf(date: string): string {
  return date.slice(0, 10)
}

export function monthLabel(key: string): string {
  const [year, month] = key.split('-')
  return `${MONTH_NAMES[Number(month) - 1] ?? month}/${year}`
}

/** Meses presentes nas datas, em ordem cronológica, com a quantidade de linhas de cada um. */
export function listMonths(dates: string[]): PeriodMonth[] {
  const counts = new Map<string, number>()
  for (const date of dates) {
    const key = dayOf(date).slice(0, 7)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, count]) => ({ key, label: monthLabel(key), count }))
}

export function dateBounds(dates: string[]): PeriodBounds | null {
  if (dates.length === 0) return null

  const days = dates.map(dayOf).sort()
  return { min: days[0], max: days[days.length - 1] }
}

export function isInPeriod(date: string, period: ImportPeriod): boolean {
  const day = dayOf(date)

  switch (period.mode) {
    case 'all':   return true
    case 'month': return day.slice(0, 7) === period.key
    case 'range': return day >= period.from && day <= period.to
  }
}

/** Intervalo que o período representa, para preencher os seletores de data. */
export function periodRange(period: ImportPeriod, bounds: PeriodBounds): { from: string; to: string } {
  switch (period.mode) {
    case 'all':
      return { from: bounds.min, to: bounds.max }
    case 'month': {
      const first = `${period.key}-01`
      return { from: first, to: format(endOfMonth(parseISO(first)), 'yyyy-MM-dd') }
    }
    case 'range':
      return { from: period.from, to: period.to }
  }
}
