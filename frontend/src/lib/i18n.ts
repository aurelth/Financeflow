import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

import ptBRCommon       from '@/locales/pt-BR/common.json'
import ptBRAuth         from '@/locales/pt-BR/auth.json'
import ptBRDashboard    from '@/locales/pt-BR/dashboard.json'
import ptBRTransactions from '@/locales/pt-BR/transactions.json'
import ptBRCategories   from '@/locales/pt-BR/categories.json'
import ptBRBudgets      from '@/locales/pt-BR/budgets.json'
import ptBRReports      from '@/locales/pt-BR/reports.json'
import ptBRImports      from '@/locales/pt-BR/imports.json'
import ptBRSettings     from '@/locales/pt-BR/settings.json'
import ptBRAdmin        from '@/locales/pt-BR/admin.json'
import ptBROnboarding   from '@/locales/pt-BR/onboarding.json'
import ptBRCalendar     from '@/locales/pt-BR/calendar.json'
import ptBRAccounts     from '@/locales/pt-BR/accounts.json'
import ptBRHealthscore   from '@/locales/pt-BR/healthscore.json'
import ptBRTransfers     from '@/locales/pt-BR/transfers.json'
import ptBRGoals         from '@/locales/pt-BR/goals.json'
import ptBRNotifications from '@/locales/pt-BR/notifications.json'
import ptBRAssistant     from '@/locales/pt-BR/assistant.json'
import ptBRTwofactor     from '@/locales/pt-BR/twofactor.json'

import enUSCommon       from '@/locales/en-US/common.json'
import enUSAuth         from '@/locales/en-US/auth.json'
import enUSDashboard    from '@/locales/en-US/dashboard.json'
import enUSTransactions from '@/locales/en-US/transactions.json'
import enUSCategories   from '@/locales/en-US/categories.json'
import enUSBudgets      from '@/locales/en-US/budgets.json'
import enUSReports      from '@/locales/en-US/reports.json'
import enUSImports      from '@/locales/en-US/imports.json'
import enUSSettings     from '@/locales/en-US/settings.json'
import enUSAdmin        from '@/locales/en-US/admin.json'
import enUSOnboarding   from '@/locales/en-US/onboarding.json'
import enUSCalendar     from '@/locales/en-US/calendar.json'
import enUSAccounts     from '@/locales/en-US/accounts.json'
import enUSHealthscore   from '@/locales/en-US/healthscore.json'
import enUSTransfers     from '@/locales/en-US/transfers.json'
import enUSGoals         from '@/locales/en-US/goals.json'
import enUSNotifications from '@/locales/en-US/notifications.json'
import enUSAssistant     from '@/locales/en-US/assistant.json'
import enUSTwofactor     from '@/locales/en-US/twofactor.json'

import esESCommon       from '@/locales/es-ES/common.json'
import esESAuth         from '@/locales/es-ES/auth.json'
import esESDashboard    from '@/locales/es-ES/dashboard.json'
import esESTransactions from '@/locales/es-ES/transactions.json'
import esESCategories   from '@/locales/es-ES/categories.json'
import esESBudgets      from '@/locales/es-ES/budgets.json'
import esESReports      from '@/locales/es-ES/reports.json'
import esESImports      from '@/locales/es-ES/imports.json'
import esESSettings     from '@/locales/es-ES/settings.json'
import esESAdmin        from '@/locales/es-ES/admin.json'
import esESOnboarding   from '@/locales/es-ES/onboarding.json'
import esESCalendar     from '@/locales/es-ES/calendar.json'
import esESAccounts     from '@/locales/es-ES/accounts.json'
import esESHealthscore   from '@/locales/es-ES/healthscore.json'
import esESTransfers     from '@/locales/es-ES/transfers.json'
import esESGoals         from '@/locales/es-ES/goals.json'
import esESNotifications from '@/locales/es-ES/notifications.json'
import esESAssistant     from '@/locales/es-ES/assistant.json'
import esESTwofactor     from '@/locales/es-ES/twofactor.json'

import frFRCommon       from '@/locales/fr-FR/common.json'
import frFRAuth         from '@/locales/fr-FR/auth.json'
import frFRDashboard    from '@/locales/fr-FR/dashboard.json'
import frFRTransactions from '@/locales/fr-FR/transactions.json'
import frFRCategories   from '@/locales/fr-FR/categories.json'
import frFRBudgets      from '@/locales/fr-FR/budgets.json'
import frFRReports      from '@/locales/fr-FR/reports.json'
import frFRImports      from '@/locales/fr-FR/imports.json'
import frFRSettings     from '@/locales/fr-FR/settings.json'
import frFRAdmin        from '@/locales/fr-FR/admin.json'
import frFROnboarding   from '@/locales/fr-FR/onboarding.json'
import frFRCalendar     from '@/locales/fr-FR/calendar.json'
import frFRAccounts     from '@/locales/fr-FR/accounts.json'
import frFRHealthscore   from '@/locales/fr-FR/healthscore.json'
import frFRTransfers     from '@/locales/fr-FR/transfers.json'
import frFRGoals         from '@/locales/fr-FR/goals.json'
import frFRNotifications from '@/locales/fr-FR/notifications.json'
import frFRAssistant     from '@/locales/fr-FR/assistant.json'
import frFRTwofactor     from '@/locales/fr-FR/twofactor.json'

export const SUPPORTED_LANGUAGES = ['pt-BR', 'en-US', 'es-ES', 'fr-FR'] as const
export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[number]

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  'pt-BR': 'Português (Brasil)',
  'en-US': 'English (US)',
  'es-ES': 'Español',
  'fr-FR': 'Français',
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      'pt-BR': {
        common:       ptBRCommon,
        auth:         ptBRAuth,
        dashboard:    ptBRDashboard,
        transactions: ptBRTransactions,
        categories:   ptBRCategories,
        budgets:      ptBRBudgets,
        reports:      ptBRReports,
        imports:      ptBRImports,
        settings:     ptBRSettings,
        admin:        ptBRAdmin,
        onboarding:   ptBROnboarding,
        accounts:     ptBRAccounts,
        calendar:     ptBRCalendar,
        healthscore:  ptBRHealthscore,
        transfers:    ptBRTransfers,
        goals:        ptBRGoals,
        assistant:    ptBRAssistant,
        twofactor:    ptBRTwofactor,
        notifications:ptBRNotifications,
      },
      'en-US': {
        common:       enUSCommon,
        auth:         enUSAuth,
        dashboard:    enUSDashboard,
        transactions: enUSTransactions,
        categories:   enUSCategories,
        budgets:      enUSBudgets,
        reports:      enUSReports,
        imports:      enUSImports,
        settings:     enUSSettings,
        admin:        enUSAdmin,
        onboarding:   enUSOnboarding,
        accounts:     enUSAccounts,
        calendar:     enUSCalendar,
        healthscore:  enUSHealthscore,
        transfers:    enUSTransfers,
        goals:        enUSGoals,
        assistant:    enUSAssistant,
        twofactor:    enUSTwofactor,
        notifications:enUSNotifications,
      },
      'es-ES': {
        common:       esESCommon,
        auth:         esESAuth,
        dashboard:    esESDashboard,
        transactions: esESTransactions,
        categories:   esESCategories,
        budgets:      esESBudgets,
        reports:      esESReports,
        imports:      esESImports,
        settings:     esESSettings,
        admin:        esESAdmin,
        onboarding:   esESOnboarding,
        accounts:     esESAccounts,
        calendar:     esESCalendar,
        healthscore:  esESHealthscore,
        transfers:    esESTransfers,
        goals:        esESGoals,
        assistant:    esESAssistant,
        twofactor:    esESTwofactor,
        notifications:esESNotifications,
      },
      'fr-FR': {
        common:       frFRCommon,
        auth:         frFRAuth,
        dashboard:    frFRDashboard,
        transactions: frFRTransactions,
        categories:   frFRCategories,
        budgets:      frFRBudgets,
        reports:      frFRReports,
        imports:      frFRImports,
        settings:     frFRSettings,
        admin:        frFRAdmin,
        onboarding:   frFROnboarding,
        accounts:     frFRAccounts,
        calendar:     frFRCalendar,
        healthscore:  frFRHealthscore,
        transfers:    frFRTransfers,
        goals:        frFRGoals,
        assistant:    frFRAssistant,
        twofactor:    frFRTwofactor,
        notifications:frFRNotifications,
      },
    },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'ff_language',
      caches: ['localStorage'],
    },
    fallbackLng: 'en-US',
    supportedLngs: SUPPORTED_LANGUAGES,
    defaultNS: 'common',
    ns: [
      'common', 'auth', 'dashboard', 'transactions', 'calendar', 'categories',
      'budgets', 'reports', 'imports', 'settings', 'admin', 'onboarding', 'accounts', 'healthscore', 'transfers', 'goals', 'notifications', 'assistant', 'twofactor',
    ],
    interpolation: {
      escapeValue: false,
    },
  })

export default i18n