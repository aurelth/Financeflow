import { useState } from 'react'
import { Bell, LogOut, Trash2, Loader2, TriangleAlert, Globe, PlayCircle, Palette } from 'lucide-react'
import ThemeOptions from '@/components/theme/ThemeOptions'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import i18n, { SUPPORTED_LANGUAGES, LANGUAGE_LABELS } from '@/lib/i18n'
import { useAuthStore } from '@/store/authStore'
import { useUpdateProfile } from '@/features/auth/api/useAuth'
import { useOnboarding } from '@/hooks/useOnboarding'
import { createDriver }  from '@/lib/driver'
import { getTourSteps, getTourTexts }  from '@/features/onboarding/steps/tourSteps'
import ChecklistRestoreButton from '@/features/onboarding/components/ChecklistRestoreButton'
import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
  useLogoutAll,
} from '../api/useSettings'
import CategoryRulesCard from '../components/CategoryRulesCard'
import DeleteAccountDialog from '../components/DeleteAccountDialog'
import type { NotificationPreferences } from '../types/settings.types'

// Antes de o servidor responder (e para quem nunca alterou), todas as notificações vêm ligadas
const DEFAULT_PREFS: NotificationPreferences = {
  budgetWarningEnabled:          true,
  budgetCriticalEnabled:         true,
  transactionDueTomorrowEnabled: true,
  transactionDueIn3DaysEnabled:  true,
  transactionDueTodayEnabled:    true,
  transactionOverdueEnabled:     true,
  weeklySummaryEnabled:          true,
  weeklySummaryEmailEnabled:     true,
}

interface ToggleProps {
  label:       string
  description: string
  checked:     boolean
  onChange:    (val: boolean) => void
}

function Toggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <div className="flex items-center justify-between py-3">
      <div className="flex-1 min-w-0 pr-4">
        <p className="text-sm font-medium" style={{ color: 'var(--ff-text-primary)' }}>
          {label}
        </p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
          {description}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className="relative flex-shrink-0 w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none"
        style={{ background: checked ? 'var(--ff-brand)' : 'var(--ff-bg-elevated)' }}
      >
        <span
          className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full transition-transform duration-200"
          style={{
            background: checked ? 'var(--ff-on-brand)' : 'var(--ff-text-muted)',
            transform:  checked ? 'translateX(20px)' : 'translateX(0)',
            boxShadow:  '0 1px 3px rgba(0,0,0,0.3)',
          }}
        />
      </button>
    </div>
  )
}

export default function SettingsPage() {
  const { t }                              = useTranslation(['settings', 'common'])
  const { data: prefs, isLoading }         = useNotificationPreferences()
  const updatePrefs                        = useUpdateNotificationPreferences()
  const logoutAll                          = useLogoutAll()
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  const user                               = useAuthStore(s => s.user)
  const { mutate: updateProfile, isPending: isSavingLang } = useUpdateProfile()
  // Idioma escolhido nesta tela; enquanto não houver escolha, vale o do perfil
  const [languageOverride, setLanguageOverride] = useState<string | null>(null)
  const selectedLanguage = languageOverride ?? user?.language ?? i18n.language ?? 'en-US'

 
  const navigate          = useNavigate()
  const { resetTour }     = useOnboarding()

  // Estado derivado: preferências do servidor + o que o usuário acabou de alternar.
  // Evita espelhar dados do servidor em useState via useEffect (render extra e risco de sobrescrever a edição).
  const [localPrefs, setLocalPrefs] = useState<Partial<NotificationPreferences>>({})
  const currentPrefs: NotificationPreferences = { ...DEFAULT_PREFS, ...prefs, ...localPrefs }

  function handleToggle(field: keyof NotificationPreferences, value: boolean) {
    setLocalPrefs(prev => ({ ...prev, [field]: value }))
    updatePrefs.mutate(
      { ...currentPrefs, [field]: value },
      {
        // Se a gravação falhar, o toggle volta ao valor que o servidor tem
        onError: () => setLocalPrefs(prev => {
          const rest = { ...prev }
          delete rest[field]
          return rest
        }),
      },
    )
  }

  function handleLanguageChange(lang: string) {
    setLanguageOverride(lang)
    i18n.changeLanguage(lang)
    localStorage.setItem('ff_language', lang)
    if (user) {
      updateProfile({
        currency: user.currency,
        timezone: user.timezone,
        language: lang,
      })
    }
  }

  // Navega para o dashboard e inicia o tour
  function handleResetTour() {
    resetTour()
    navigate('/dashboard')
    setTimeout(() => {
      const driverObj = createDriver()
      driverObj.setSteps(getTourSteps(t))
      driverObj.setConfig({
        ...getTourTexts(t),
        onDestroyStarted: () => driverObj.destroy(),
      })
      driverObj.drive()
    }, 600)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 size={24} className="animate-spin" style={{ color: 'var(--ff-brand-ink)' }} />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">

      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--ff-text-primary)' }}>
          {t('settings:page.title')}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--ff-text-muted)' }}>
          {t('settings:page.subtitle')}
        </p>
      </div>

      {/* Idioma */}
      <div
        className="rounded-2xl p-6"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="flex items-center gap-2 mb-2">
          <Globe size={16} style={{ color: 'var(--ff-brand-ink)' }} />
          <h2 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
            {t('settings:sections.language')}
          </h2>
        </div>
        <p className="text-xs mb-5" style={{ color: 'var(--ff-text-muted)' }}>
          {t('settings:language.subtitle')}
        </p>

        <div className="grid grid-cols-2 gap-3">
          {SUPPORTED_LANGUAGES.map(lang => (
            <button
              key={lang}
              onClick={() => handleLanguageChange(lang)}
              disabled={isSavingLang}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all disabled:opacity-50"
              style={selectedLanguage === lang
                ? { background: 'var(--ff-brand-soft)', border: '1px solid var(--ff-brand)', color: 'var(--ff-brand-ink)' }
                : { background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }
              }
              onMouseEnter={e => {
                if (selectedLanguage !== lang)
                  e.currentTarget.style.borderColor = 'var(--ff-brand)'
              }}
              onMouseLeave={e => {
                if (selectedLanguage !== lang)
                  e.currentTarget.style.borderColor = 'var(--ff-border)'
              }}
            >
              <span className="text-lg">
                {lang === 'pt-BR' ? '🇧🇷' : lang === 'en-US' ? '🇺🇸' : lang === 'es-ES' ? '🇪🇸' : '🇫🇷'}
              </span>
              {LANGUAGE_LABELS[lang]}
              {selectedLanguage === lang && (
                <span className="ml-auto text-xs" style={{ color: 'var(--ff-brand-ink)' }}>✓</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Aparência */}
      <div
        className="rounded-2xl p-6"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="flex items-center gap-2 mb-2">
          <Palette size={16} style={{ color: 'var(--ff-brand-ink)' }} />
          <h2 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
            {t('settings:sections.appearance')}
          </h2>
        </div>
        <p className="text-xs mb-5" style={{ color: 'var(--ff-text-muted)' }}>
          {t('settings:appearance.subtitle')}
        </p>
        <ThemeOptions />
      </div>

      {/* Notificações */}
      <div
        className="rounded-2xl p-6"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="flex items-center gap-2 mb-2">
          <Bell size={16} style={{ color: 'var(--ff-brand-ink)' }} />
          <h2 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
            {t('settings:sections.notifications')}
          </h2>
        </div>
        <p className="text-xs mb-4" style={{ color: 'var(--ff-text-muted)' }}>
          {t('settings:notifications.subtitle')}
        </p>

        <div style={{ borderTop: '1px solid var(--ff-border)' }}>
          <Toggle
            label={t('settings:notifications.budgetWarning.label')}
            description={t('settings:notifications.budgetWarning.description')}
            checked={currentPrefs.budgetWarningEnabled}
            onChange={val => handleToggle('budgetWarningEnabled', val)}
          />
          <div style={{ borderTop: '1px solid var(--ff-border-subtle)' }}>
            <Toggle
              label={t('settings:notifications.budgetCritical.label')}
              description={t('settings:notifications.budgetCritical.description')}
              checked={currentPrefs.budgetCriticalEnabled}
              onChange={val => handleToggle('budgetCriticalEnabled', val)}
            />
          </div>
          <div style={{ borderTop: '1px solid var(--ff-border-subtle)' }}>
            <Toggle
              label={t('settings:notifications.dueTomorrow.label')}
              description={t('settings:notifications.dueTomorrow.description')}
              checked={currentPrefs.transactionDueTomorrowEnabled}
              onChange={val => handleToggle('transactionDueTomorrowEnabled', val)}
            />
          </div>
          <div style={{ borderTop: '1px solid var(--ff-border-subtle)' }}>
            <Toggle
              label={t('settings:notifications.dueIn3Days.label')}
              description={t('settings:notifications.dueIn3Days.description')}
              checked={currentPrefs.transactionDueIn3DaysEnabled}
              onChange={val => handleToggle('transactionDueIn3DaysEnabled', val)}
            />
          </div>
          <div style={{ borderTop: '1px solid var(--ff-border-subtle)' }}>
            <Toggle
              label={t('settings:notifications.dueToday.label')}
              description={t('settings:notifications.dueToday.description')}
              checked={currentPrefs.transactionDueTodayEnabled}
              onChange={val => handleToggle('transactionDueTodayEnabled', val)}
            />
          </div>
          <div style={{ borderTop: '1px solid var(--ff-border-subtle)' }}>
            <Toggle
              label={t('settings:notifications.overdue.label')}
              description={t('settings:notifications.overdue.description')}
              checked={currentPrefs.transactionOverdueEnabled}
              onChange={val => handleToggle('transactionOverdueEnabled', val)}
            />
          </div>
          <div style={{ borderTop: '1px solid var(--ff-border-subtle)' }}>
            <Toggle
              label={t('settings:notifications.weeklySummary.label')}
              description={t('settings:notifications.weeklySummary.description')}
              checked={currentPrefs.weeklySummaryEnabled}
              onChange={val => handleToggle('weeklySummaryEnabled', val)}
            />
          </div>
          <div style={{ borderTop: '1px solid var(--ff-border-subtle)' }}>
            <Toggle
              label={t('settings:notifications.weeklySummaryEmail.label')}
              description={t('settings:notifications.weeklySummaryEmail.description')}
              checked={currentPrefs.weeklySummaryEmailEnabled}
              onChange={val => handleToggle('weeklySummaryEmailEnabled', val)}
            />
          </div>
        </div>
      </div>

      {/* Tutorial */}
      <div
        className="rounded-2xl p-6"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="flex items-center gap-2 mb-2">
          <PlayCircle size={16} style={{ color: 'var(--ff-brand-ink)' }} />
          <h2 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
            {t('settings:tutorial.title')}
          </h2>
        </div>
        <p className="text-xs mb-5" style={{ color: 'var(--ff-text-muted)' }}>
          {t('settings:tutorial.subtitle')}
        </p>

        <button
          onClick={handleResetTour}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
          style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
          onMouseEnter={e => {
            e.currentTarget.style.background = 'var(--ff-bg-elevated)'
            e.currentTarget.style.color      = 'var(--ff-text-primary)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'transparent'
            e.currentTarget.style.color      = 'var(--ff-text-secondary)'
          }}
        >
          <PlayCircle size={15} />
          {t('settings:tutorial.start')}
        </button>

        {/* Só aparece depois de o checklist do Dashboard ser dispensado */}
        <div className="mt-3">
          <ChecklistRestoreButton />
        </div>
      </div>

      {/* Regras de categorização aprendidas nas importações */}
      <CategoryRulesCard />

      {/* Sessão */}
      <div
        className="rounded-2xl p-6"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="flex items-center gap-2 mb-2">
          <LogOut size={16} style={{ color: 'var(--ff-brand-ink)' }} />
          <h2 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
            {t('settings:session.title')}
          </h2>
        </div>
        <p className="text-xs mb-5" style={{ color: 'var(--ff-text-muted)' }}>
          {t('settings:session.subtitle')}
        </p>

        <button
          onClick={() => logoutAll.mutate()}
          disabled={logoutAll.isPending}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
          style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
          onMouseEnter={e => {
            e.currentTarget.style.background = 'var(--ff-bg-elevated)'
            e.currentTarget.style.color      = 'var(--ff-text-primary)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'transparent'
            e.currentTarget.style.color      = 'var(--ff-text-secondary)'
          }}
        >
          <LogOut size={15} />
          {logoutAll.isPending ? t('common:actions.loading') : t('settings:session.logoutAll')}
        </button>
      </div>

      {/* Zona de perigo */}
      <div
        className="rounded-2xl p-6"
        style={{ background: 'color-mix(in srgb, var(--ff-expense) 4%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-expense) 20%, transparent)' }}
      >
        <div className="flex items-center gap-2 mb-2">
          <TriangleAlert size={16} style={{ color: 'var(--ff-expense)' }} />
          <h2 className="font-semibold" style={{ color: 'var(--ff-expense)' }}>
            {t('settings:danger.title')}
          </h2>
        </div>
        <p className="text-xs mb-5" style={{ color: 'var(--ff-text-muted)' }}>
          {t('settings:danger.subtitle')}
        </p>

        <button
          onClick={() => setShowDeleteDialog(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
          style={{ background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', color: 'var(--ff-expense)', border: '1px solid color-mix(in srgb, var(--ff-expense) 30%, transparent)' }}
          onMouseEnter={e => (e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-expense) 18%, transparent)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-expense) 10%, transparent)')}
        >
          <Trash2 size={15} />
          {t('settings:danger.deleteAccount')}
        </button>
      </div>

      {showDeleteDialog && (
        <DeleteAccountDialog onClose={() => setShowDeleteDialog(false)} />
      )}
    </div>
  )
}