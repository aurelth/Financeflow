import { Outlet } from 'react-router-dom'
import { Check, TrendingUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ThemeToggle from '@/components/theme/ThemeToggle'

const RING = 'color-mix(in srgb, var(--ff-on-hero) 16%, transparent)'

function Brand({ onHero = false }: { onHero?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="w-9 h-9 rounded-[11px] flex items-center justify-center"
        style={{
          background: onHero ? 'transparent' : 'var(--ff-brand)',
          color: onHero ? 'var(--ff-on-hero)' : 'var(--ff-on-brand)',
        }}
      >
        <TrendingUp size={onHero ? 28 : 20} strokeWidth={2.4} aria-hidden="true" />
      </div>
      <span
        className="text-xl font-semibold tracking-tight"
        style={{ color: onHero ? 'var(--ff-on-hero)' : 'var(--ff-text-primary)' }}
      >
        FinanceFlow
      </span>
    </div>
  )
}

function Rings() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div
        className="absolute rounded-full"
        style={{ right: -260, bottom: -300, width: 900, height: 900, border: `1px solid ${RING}` }}
      />
      <div
        className="absolute rounded-full"
        style={{ right: -120, bottom: -160, width: 620, height: 620, border: `1px solid ${RING}` }}
      />
      <div
        className="absolute rounded-full"
        style={{ right: 20, bottom: -20, width: 340, height: 340, border: `1px solid ${RING}` }}
      />
    </div>
  )
}

// Telas de acesso: painel do formulário + painel de destaque (web) ou faixa no topo + folha (mobile)
export default function AuthLayout() {
  const { t } = useTranslation('auth')
  const bullets = [t('hero.bullet1'), t('hero.bullet2'), t('hero.bullet3')]

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row" style={{ background: 'var(--ff-bg-card)' }}>
      {/* Faixa de marca — apenas mobile */}
      <header
        className="lg:hidden relative overflow-hidden px-6 pt-10 pb-12"
        style={{ background: 'var(--ff-hero)', color: 'var(--ff-on-hero)' }}
      >
        <Rings />
        <div className="relative flex flex-col gap-3">
          <Brand onHero />
          <p className="text-sm" style={{ opacity: 0.92 }}>{t('hero.title')}</p>
        </div>
      </header>

      {/* Formulário */}
      <main
        className="relative flex-1 lg:flex-[1_1_50%] flex flex-col items-center justify-center px-6 py-10 lg:px-8 lg:py-12 -mt-6 lg:mt-0 rounded-t-3xl lg:rounded-none"
        style={{ background: 'var(--ff-bg-card)' }}
      >
        <div className="absolute top-3 right-3 lg:top-5 lg:right-5">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-[400px] flex flex-col gap-8">
          <div className="hidden lg:block">
            <Brand />
          </div>
          <Outlet />
        </div>
      </main>

      {/* Painel de destaque — apenas web */}
      <aside
        className="hidden lg:flex relative overflow-hidden flex-[1_1_50%] flex-col justify-center p-16"
        style={{ background: 'var(--ff-hero)', color: 'var(--ff-on-hero)' }}
      >
        <Rings />
        <div className="relative max-w-[520px] flex flex-col gap-7">
          <Brand onHero />
          <h2 className="text-[40px] font-semibold leading-[1.15]" style={{ letterSpacing: '-0.03em' }}>
            {t('hero.title')}
          </h2>
          <p className="text-[17px]" style={{ opacity: 0.92 }}>{t('hero.subtitle')}</p>
          <ul className="flex flex-col gap-3.5 text-base">
            {bullets.map(b => (
              <li key={b} className="flex items-center gap-3">
                <Check size={20} strokeWidth={2.4} className="shrink-0" aria-hidden="true" />
                {b}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}
