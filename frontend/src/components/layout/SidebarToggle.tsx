import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { SIDEBAR_SHORTCUT } from '@/lib/sidebarShortcut'
import { useSidebarStore } from '@/store/sidebarStore'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

// Estado e rótulo comuns às duas formas do botão
function useSidebarToggle() {
  const { t } = useTranslation('common')
  const collapsed       = useSidebarStore(s => s.collapsed)
  const toggleCollapsed = useSidebarStore(s => s.toggleCollapsed)

  const label = collapsed ? t('nav.expandMenu') : t('nav.collapseMenu')

  return { collapsed, toggleCollapsed, label }
}

// Balão à direita do botão, com o atalho de teclado
function ToggleTooltip({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="right">
          {label}
          <kbd
            className="ml-2 rounded px-1 py-px text-[11px] font-normal"
            style={{ color: 'var(--ff-text-muted)', border: '1px solid var(--ff-border)' }}
          >
            {SIDEBAR_SHORTCUT}
          </kbd>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

// Recolhe o menu lateral do desktop; fica no cabeçalho da Sidebar, ao lado do logo.
// No celular quem abre o menu é o botão hambúrguer do cabeçalho.
export default function SidebarToggle({ className }: { className?: string }) {
  const { collapsed, toggleCollapsed, label } = useSidebarToggle()
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose

  return (
    <ToggleTooltip label={label}>
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label={label}
        aria-expanded={!collapsed}
        className={cn(
          'w-9 h-9 flex flex-shrink-0 items-center justify-center rounded-xl transition-colors',
          'hover:bg-[var(--ff-bg-elevated)] hover:text-[var(--ff-text-primary)]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ff-brand)]',
          className
        )}
        style={{ color: 'var(--ff-text-muted)' }}
      >
        <Icon size={20} />
      </button>
    </ToggleTooltip>
  )
}

// Menu recolhido: o botão fica por cima do logo, invisível. Ao passar o mouse ou focar com Tab,
// o logo dá lugar ao ícone de expandir (o posicionamento sobre o logo vem do className).
export function SidebarLogoToggle({ className }: { className?: string }) {
  const { collapsed, toggleCollapsed, label } = useSidebarToggle()

  return (
    <ToggleTooltip label={label}>
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label={label}
        aria-expanded={!collapsed}
        className={cn(
          'group w-9 h-9 rounded-xl',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ff-brand)]',
          className
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex h-full w-full items-center justify-center rounded-xl opacity-0 transition-opacity duration-150',
            'group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none'
          )}
          style={{ background: 'var(--ff-brand-soft)', color: 'var(--ff-brand-ink)' }}
        >
          <PanelLeftOpen size={20} />
        </span>
      </button>
    </ToggleTooltip>
  )
}
