import {
  BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import type { CategoryComparison, PeriodData } from '../types/dashboard.types'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'

interface ComparisonBarChartProps {
  categories: CategoryComparison[]
  periods:    PeriodData[]
}

const PERIOD_COLORS = ['var(--ff-scheduled)', 'var(--ff-income)', 'var(--ff-pending)']

export default function ComparisonBarChart({ categories, periods }: ComparisonBarChartProps) {
  const { t } = useTranslation('dashboard')
  const { formatCurrency, formatCurrencyCompact, formatMonthShort } = useLocale()
  if (categories.length === 0) {
    return (
      <div
        className="rounded-2xl p-5"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="mb-4">
          <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
            {t('comparison.categoryChart')}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
            {t('comparison.categorySubtitle')}
          </p>
        </div>
        <div className="flex items-center justify-center h-[220px]">
          <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>
            {t('comparison.noExpenses')}
          </p>
        </div>
      </div>
    )
  }

  const top8 = [...categories]
    .sort((a, b) => Math.max(...b.values) - Math.max(...a.values))
    .slice(0, 8)

  const chartData = top8.map(cat => {
    const entry: Record<string, string | number> = { name: cat.categoryName }
    periods.forEach((p, i) => {
      entry[`${formatMonthShort(p.month)}/${p.year}`] = cat.values[i] ?? 0
    })
    return entry
  })

  const periodLabels = periods.map(p => `${formatMonthShort(p.month)}/${p.year}`)

  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <div className="mb-4">
        <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
          {t('comparison.categoryChart')}
        </h3>
        <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
          {t('comparison.categorySubtitle')}
        </p>
      </div>

      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }} barGap={2}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--ff-chart-grid)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--ff-border)' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={formatCurrencyCompact}
            tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={60}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--ff-bg-card)',
              border: '1px solid var(--ff-border)',
              borderRadius: '12px',
              fontSize: '12px',
              color: 'var(--ff-text-secondary)',
            }}
            formatter={(value) => [formatCurrency(Number(value))]}
          />
          <Legend wrapperStyle={{ fontSize: 12, color: 'var(--ff-text-muted)' }} />
          {periodLabels.map((label, i) => (
            <Bar key={label} dataKey={label} fill={PERIOD_COLORS[i]} radius={[4, 4, 0, 0]} maxBarSize={28} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}