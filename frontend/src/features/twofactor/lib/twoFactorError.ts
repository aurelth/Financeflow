import i18n from '@/lib/i18n'
import { getApiErrorMessage } from '@/lib/apiError'

// A API sinaliza os erros do 2FA como validação (422) com um código por campo, ex.: { "Code": ["invalid"] }.
// O texto exibido vem das traduções (`twofactor:errors.<campo>_<código>`), então segue o idioma ativo.
export function getTwoFactorErrorMessage(err: unknown, fallback?: string): string {
  const errors = (err as { response?: { data?: { errors?: Record<string, string[] | string> } } } | null | undefined)
    ?.response?.data?.errors

  if (errors) {
    for (const [field, value] of Object.entries(errors)) {
      const code = Array.isArray(value) ? value[0] : value
      if (typeof code !== 'string' || !/^[a-z_]+$/i.test(code)) continue

      const key = `twofactor:errors.${field.toLowerCase()}_${code.toLowerCase()}`
      if (i18n.exists(key)) return i18n.t(key)
    }
  }

  return getApiErrorMessage(err, fallback ?? i18n.t('twofactor:errors.generic'))
}
