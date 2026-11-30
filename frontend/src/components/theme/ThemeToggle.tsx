import { Check, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useTranslation } from 'react-i18next'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { THEME_OPTIONS, type ThemeValue } from './themeConfig'

// Botão de ícone com menu Claro / Escuro / Sistema (cabeçalho e telas de acesso)
export default function ThemeToggle({ className }: { className?: string }) {
  const { t } = useTranslation('common')
  const { theme = 'light', setTheme, resolvedTheme } = useTheme()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('theme.toggle')}
          title={t('theme.toggle')}
          data-testid="theme-toggle"
          className={`p-2 rounded-xl transition-colors hover:bg-[var(--ff-bg-elevated)] ${className ?? ''}`}
          style={{ color: 'var(--ff-text-secondary)' }}
        >
          {resolvedTheme === 'dark' ? <Moon size={20} /> : <Sun size={20} />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-44"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        {THEME_OPTIONS.map(({ value, icon: Icon, labelKey }) => (
          <DropdownMenuItem
            key={value}
            onClick={() => setTheme(value satisfies ThemeValue)}
            className="cursor-pointer"
            style={{ color: 'var(--ff-text-secondary)' }}
          >
            <Icon size={14} className="mr-2" />
            <span className="flex-1">{t(labelKey)}</span>
            {theme === value && <Check size={14} style={{ color: 'var(--ff-brand-ink)' }} />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
