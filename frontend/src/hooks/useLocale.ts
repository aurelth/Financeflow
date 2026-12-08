import { useTranslation } from 'react-i18next'
import { useAuthStore }   from '@/store/authStore'
import {
  capitalizeFirst, formatCurrency, formatCurrencyCompact, formatDate, formatDateTime,
  formatMonthName, formatMonthShort, formatMonthYear, formatMonthYearInSentence, formatNumber, getCurrencySymbol,
} from '@/lib/format'
import type { SupportedLanguage } from '@/lib/i18n'

export function useLocale() {
  const { i18n }   = useTranslation()
  const user        = useAuthStore(s => s.user)

  const language = (i18n.language ?? 'en-US') as SupportedLanguage
  const currency = user?.currency ?? 'BRL'

  return {
    language,
    currency,
    currencySymbol: getCurrencySymbol(currency, language),
    formatCurrency: (value: number, fractionDigits?: number) =>
      formatCurrency(value, language, currency, fractionDigits),
    formatCurrencyCompact: (value: number) =>
      formatCurrencyCompact(value, language, currency),
    formatMonthName: (month: number) =>
      formatMonthName(month, language),
    formatMonthShort: (month: number) =>
      formatMonthShort(month, language),
    formatDate: (date: string | Date) =>
      formatDate(date, language),
    formatDateTime: (date: string | Date) =>
      formatDateTime(date, language),
    // Sozinho ou no início de frase: "Março de 2026"
    formatMonthYear: (month: number, year: number) =>
      formatMonthYear(month, year, language),
    // No meio de uma frase: "março de 2026"
    formatMonthYearInSentence: (month: number, year: number) =>
      formatMonthYearInSentence(month, year, language),
    // Inicial maiúscula para textos de data gerados pelo navegador ("segunda-feira, 8 de dezembro")
    capitalizeFirst: (text: string) =>
      capitalizeFirst(text, language),
    formatNumber: (value: number, decimals?: number) =>
      formatNumber(value, language, decimals),
  }
}