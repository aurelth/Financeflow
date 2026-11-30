import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'

export type ThemeValue = 'light' | 'dark' | 'system'

export const THEME_OPTIONS: { value: ThemeValue; icon: LucideIcon; labelKey: string }[] = [
  { value: 'light',  icon: Sun,     labelKey: 'theme.light'  },
  { value: 'dark',   icon: Moon,    labelKey: 'theme.dark'   },
  { value: 'system', icon: Monitor, labelKey: 'theme.system' },
]
