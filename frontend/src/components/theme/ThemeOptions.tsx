import { useTheme } from 'next-themes'
import { useTranslation } from 'react-i18next'
import { THEME_OPTIONS } from './themeConfig'

// Seletor em três opções para a tela de Configurações
export default function ThemeOptions() {
  const { t } = useTranslation('common')
  const { theme = 'light', setTheme } = useTheme()

  return (
    <div
      role="radiogroup"
      aria-label={t('theme.label')}
      className="flex flex-wrap gap-2"
    >
      {THEME_OPTIONS.map(({ value, icon: Icon, labelKey }) => {
        const selected = theme === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setTheme(value)}
            className="flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-sm font-medium transition-colors"
            style={{
              background: selected ? 'var(--ff-brand-soft)' : 'var(--ff-bg-elevated)',
              color: selected ? 'var(--ff-brand-ink)' : 'var(--ff-text-secondary)',
              border: `1px solid ${selected ? 'var(--ff-brand)' : 'var(--ff-border)'}`,
            }}
          >
            <Icon size={16} />
            {t(labelKey)}
          </button>
        )
      })}
    </div>
  )
}
