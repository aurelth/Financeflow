import {
  PieChart, Pie, Cell,
  Tooltip, ResponsiveContainer,
} from 'recharts'
import type { ExpensesByCategory } from '../types/dashboard.types'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'

interface PieChartCardProps {
  data: ExpensesByCategory[]
}

export default function PieChartCard({ data }: PieChartCardProps) {
  const { t } = useTranslation('dashboard')
  const { formatCurrency } = useLocale()
  const total = data.reduce((sum, d) => sum + d.total, 0)
  if (data.length === 0) {
    return (
      <div
        className="rounded-2xl p-5"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="mb-4">
          <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
            {t('charts.expensesByCategory')}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
            {t('charts.expensesByCategorySubtitle')}
          </p>
        </div>
        <div className="flex items-center justify-center h-[220px]">
          <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>
            {t('charts.noExpenses')}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <div className="mb-4">
        <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
          {t('charts.expensesByCategory')}
        </h3>
        <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
          {t('charts.expensesByCategorySubtitle')}
        </p>
      </div>

      <div className="relative">
      <div
        className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
        style={{ height: 220 }}
      >
        <span
          className="text-[13px] font-semibold text-center whitespace-pre-line"
          style={{ color: 'var(--ff-text-primary)' }}
        >
          {`${t('charts.total')}\n${formatCurrency(total)}`}
        </span>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={55}
            outerRadius={85}
            paddingAngle={2}
            dataKey="total"
            nameKey="categoryName"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.categoryColor} stroke="var(--ff-bg-card)" strokeWidth={2} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--ff-bg-card)',
              border: '1px solid var(--ff-border)',
              borderRadius: '12px',
              fontSize: '12px',
              color: 'var(--ff-text-secondary)',
            }}
            formatter={(value, name) => [formatCurrency(Number(value)), name]}
          />
        </PieChart>
      </ResponsiveContainer>
      </div>

      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-2">
        {data.map((entry, index) => (
          <li key={`legend-${index}`} className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--ff-text-secondary)' }}>
            <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: entry.categoryColor }} />
            {entry.categoryName} ({entry.percentage?.toFixed(1) ?? 0}%)
          </li>
        ))}
      </ul>
    </div>
  )
}