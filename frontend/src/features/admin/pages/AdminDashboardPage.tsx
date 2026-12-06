import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Users, UserCheck, UserX, ShieldCheck, Tag, Loader2, ArrowRight } from 'lucide-react'
import { useAdminMetrics } from '../api/useAdmin'
import { useLocale } from '@/hooks/useLocale'

interface MetricCardProps {
  label:   string
  value:   number
  icon:    React.ReactNode
  color:   string
  bg:      string
  border:  string
}

function MetricCard({ label, value, icon, color, bg, border }: MetricCardProps) {
  const { formatNumber } = useLocale()
  return (
    <div
      className="rounded-2xl p-5 flex items-center gap-4"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <div
        className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: bg, border }}
      >
        <span style={{ color }}>{icon}</span>
      </div>
      <div>
        <p className="text-2xl font-bold" style={{ color: 'var(--ff-text-primary)' }}>
          {formatNumber(value, 0)}
        </p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
          {label}
        </p>
      </div>
    </div>
  )
}

export default function AdminDashboardPage() {
  const { t } = useTranslation('admin')
  const { data: metrics, isLoading } = useAdminMetrics()
  const navigate = useNavigate()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 size={24} className="animate-spin" style={{ color: 'var(--ff-brand-ink)' }} />
      </div>
    )
  }

  const cards: MetricCardProps[] = [
    {
      label:  t('dashboard.metrics.totalUsers'),
      value:  metrics?.totalUsers        ?? 0,
      icon:   <Users size={22} />,
      color:  'var(--ff-transfer)',
      bg:     'color-mix(in srgb, var(--ff-scheduled) 10%, transparent)',
      border: '1px solid color-mix(in srgb, var(--ff-scheduled) 20%, transparent)',
    },
    {
      label:  t('dashboard.metrics.activeUsers'),
      value:  metrics?.activeUsers       ?? 0,
      icon:   <UserCheck size={22} />,
      color:  'var(--ff-brand-ink)',
      bg:     'var(--ff-brand-soft)',
      border: '1px solid color-mix(in srgb, var(--ff-income) 30%, transparent)',
    },
    {
      label:  t('dashboard.metrics.inactiveUsers'),
      value:  metrics?.inactiveUsers     ?? 0,
      icon:   <UserX size={22} />,
      color:  'var(--ff-expense)',
      bg:     'color-mix(in srgb, var(--ff-expense) 10%, transparent)',
      border: '1px solid color-mix(in srgb, var(--ff-expense) 20%, transparent)',
    },
    {
      label:  t('dashboard.metrics.activeAdmins'),
      value:  metrics?.totalAdmins       ?? 0,
      icon:   <ShieldCheck size={22} />,
      color:  'var(--ff-pending)',
      bg:     'color-mix(in srgb, var(--ff-pending) 10%, transparent)',
      border: '1px solid color-mix(in srgb, var(--ff-pending) 20%, transparent)',
    },
    {
      label:  t('dashboard.metrics.defaultCategories'),
      value:  metrics?.defaultCategories ?? 0,
      icon:   <Tag size={22} />,
      color:  'var(--ff-scheduled)',
      bg:     'color-mix(in srgb, var(--ff-scheduled) 10%, transparent)',
      border: '1px solid color-mix(in srgb, var(--ff-scheduled) 20%, transparent)',
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--ff-text-primary)' }}>
          {t('dashboard.title')}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--ff-text-muted)' }}>
          {t('dashboard.subtitle')}
        </p>
      </div>

      {/* Cards de métricas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map(card => (
          <MetricCard key={card.label} {...card} />
        ))}
      </div>

      {/* Ações rápidas */}
      <div
        className="rounded-2xl p-6"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <h2 className="font-semibold mb-4" style={{ color: 'var(--ff-text-primary)' }}>
          {t('dashboard.quickActions')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => navigate('/admin/users')}
            className="flex items-center justify-between px-4 py-3 rounded-xl transition-colors text-left"
            style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)' }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--ff-brand)')}
            onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--ff-border)')}
          >
            <div className="flex items-center gap-3">
              <Users size={16} style={{ color: 'var(--ff-brand-ink)' }} />
              <div>
                <p className="text-sm font-medium" style={{ color: 'var(--ff-text-primary)' }}>
                  {t('dashboard.manageUsers')}
                </p>
                <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
                  {t('dashboard.usersRegistered', { count: metrics?.totalUsers ?? 0 })}
                </p>
              </div>
            </div>
            <ArrowRight size={16} style={{ color: 'var(--ff-text-muted)' }} />
          </button>

          <button
            onClick={() => navigate('/admin/categories')}
            className="flex items-center justify-between px-4 py-3 rounded-xl transition-colors text-left"
            style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)' }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--ff-brand)')}
            onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--ff-border)')}
          >
            <div className="flex items-center gap-3">
              <Tag size={16} style={{ color: 'var(--ff-brand-ink)' }} />
              <div>
                <p className="text-sm font-medium" style={{ color: 'var(--ff-text-primary)' }}>
                  {t('dashboard.metrics.defaultCategories')}
                </p>
                <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
                  {t('dashboard.categoriesConfigured', { count: metrics?.defaultCategories ?? 0 })}
                </p>
              </div>
            </div>
            <ArrowRight size={16} style={{ color: 'var(--ff-text-muted)' }} />
          </button>
        </div>
      </div>
    </div>
  )
}