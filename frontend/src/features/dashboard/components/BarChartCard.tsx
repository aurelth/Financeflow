import {
  BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import type { WeeklyComparison } from '../types/dashboard.types'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'

interface BarChartCardProps {
  data: WeeklyComparison[]
}

export default function BarChartCard({ data }: BarChartCardProps) {
  const { t } = useTranslation('dashboard')
  const { formatCurrency, formatCurrencyCompact } = useLocale()

  const seriesName = (key: unknown) => t(key === 'income' ? 'charts.series.income' : 'charts.series.expense')

  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <div className="mb-4">
        <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
          {t('charts.weeklyComparison')}
        </h3>
        <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
          {t('charts.weeklyComparisonSubtitle')}
        </p>
      </div>

      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--ff-chart-grid)" vertical={false} />
          <XAxis
            dataKey="label"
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
            formatter={(value, name) => [
              formatCurrency(Number(value)),
              seriesName(name),
            ]}
          />
          <Legend
            formatter={seriesName}
            wrapperStyle={{ fontSize: 12, color: 'var(--ff-text-muted)' }}
          />
          <Bar dataKey="income"   fill="var(--ff-income)" radius={[4, 4, 0, 0]} maxBarSize={32} />
          <Bar dataKey="expenses" fill="var(--ff-expense)" radius={[4, 4, 0, 0]} maxBarSize={32} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}