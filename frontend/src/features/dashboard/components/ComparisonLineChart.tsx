import {
  LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import type { PeriodData } from '../types/dashboard.types'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'

interface ComparisonLineChartProps {
  periods: PeriodData[]
}

const PERIOD_COLORS = ['var(--ff-scheduled)', 'var(--ff-income)', 'var(--ff-pending)']

export default function ComparisonLineChart({ periods }: ComparisonLineChartProps) {
  const { t } = useTranslation('dashboard')
  const { formatCurrency, formatCurrencyCompact, formatMonthShort } = useLocale()
  const chartData = [
    {
      metric: t('comparison.metrics.income'),
      ...Object.fromEntries(periods.map(p => [`${formatMonthShort(p.month)}/${p.year}`, p.totalIncome])),
    },
    {
      metric: t('comparison.metrics.expenses'),
      ...Object.fromEntries(periods.map(p => [`${formatMonthShort(p.month)}/${p.year}`, p.totalExpenses])),
    },
    {
      metric: t('comparison.metrics.balance'),
      ...Object.fromEntries(periods.map(p => [`${formatMonthShort(p.month)}/${p.year}`, p.balance])),
    },
  ]

  const periodLabels = periods.map(p => `${formatMonthShort(p.month)}/${p.year}`)

  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <div className="mb-4">
        <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
          {t('comparison.evolutionChart')}
        </h3>
        <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
          {t('comparison.evolutionSubtitle')}
        </p>
      </div>

      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--ff-chart-grid)" vertical={false} />
          <XAxis
            dataKey="metric"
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
            <Line
              key={label}
              type="monotone"
              dataKey={label}
              stroke={PERIOD_COLORS[i]}
              strokeWidth={2}
              dot={{ fill: PERIOD_COLORS[i], r: 5 }}
              activeDot={{ r: 6 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}