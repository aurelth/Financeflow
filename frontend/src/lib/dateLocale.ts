import type { Locale } from 'date-fns'
import { enUS, es, fr, ptBR } from 'date-fns/locale'

export const DATE_FNS_LOCALES: Record<string, Locale> = {
  'pt-BR': ptBR,
  'en-US': enUS,
  'es-ES': es,
  'fr-FR': fr,
}

/** Locale do date-fns para o idioma ativo do app (en-US como fallback). */
export function getDateFnsLocale(language: string): Locale {
  return DATE_FNS_LOCALES[language] ?? enUS
}
