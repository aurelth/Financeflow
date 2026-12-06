import {
  PieChart, Pie, Cell,
  Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { ReportByCategoryDto, CategoryReportItemDto } from '../../types/analytics.types'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'

interface Props { data: ReportByCategoryDto }

const FALLBACK_COLORS = [
  'var(--ff-chart-1)', 'var(--ff-chart-2)', 'var(--ff-chart-3)', 'var(--ff-chart-4)', 'var(--ff-chart-5)',
  'var(--ff-chart-6)', 'var(--ff-chart-7)', 'var(--ff-chart-8)', 'var(--ff-brand)', 'var(--ff-income)',
]

function CategoryRow({ item, index }: { item: CategoryReportItemDto; index: number }) {
  const { t } = useTranslation('reports')
  const { formatCurrency, formatNumber } = useLocale()
  const [expanded, setExpanded] = useState(false)
  const color = item.categoryColor || FALLBACK_COLORS[index % FALLBACK_COLORS.length]
  const hasSubcategories = item.subcategories.length > 0

  return (
    <>
      <div
        className="grid px-4 py-3 items-center text-sm cursor-pointer transition-colors"
        style={{
          gridTemplateColumns: '2fr 1fr 1fr 1fr 32px',
          background: 'var(--ff-bg-card)',
        }}
        onClick={() => hasSubcategories && setExpanded(e => !e)}
        onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
        onMouseLeave={e => (e.currentTarget.style.background = 'var(--ff-bg-card)')}
      >
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full flex-shrink-0"
            style={{ background: color }}
          />
          <span style={{ color: 'var(--ff-text-primary)' }}>
            {item.categoryIcon} {item.categoryName}
          </span>
        </div>
        <span className="text-right" style={{ color: item.type === 'Expense' ? 'var(--ff-expense)' : 'var(--ff-income)' }}>
          {formatCurrency(item.amount)}
        </span>
        <span className="text-right" style={{ color: 'var(--ff-text-muted)' }}>
          {formatNumber(item.percentage, 1)}%
        </span>
        <span className="text-right" style={{ color: 'var(--ff-text-muted)' }}>
          {t('transactionsCount', { count: item.transactionCount })}
        </span>
        <span className="flex justify-end" style={{ color: 'var(--ff-text-muted)' }}>
          {hasSubcategories && (expanded
            ? <ChevronDown size={14} />
            : <ChevronRight size={14} />
          )}
        </span>
      </div>

      {/* Subcategorias */}
      {expanded && item.subcategories.map(sub => (
        <div
          key={sub.subcategoryId}
          className="grid px-4 py-2.5 text-xs"
          style={{
            gridTemplateColumns: '2fr 1fr 1fr 1fr 32px',
            background: 'var(--ff-bg-elevated)',
            borderTop: '1px solid var(--ff-border)',
          }}
        >
          <span className="pl-6" style={{ color: 'var(--ff-text-muted)' }}>
            └ {sub.subcategoryName}
          </span>
          <span className="text-right" style={{ color: item.type === 'Expense' ? 'var(--ff-expense)' : 'var(--ff-income)' }}>
            {formatCurrency(sub.amount)}
          </span>
          <span className="text-right" style={{ color: 'var(--ff-text-muted)' }}>
            {formatNumber(sub.percentage, 1)}%
          </span>
          <span className="text-right" style={{ color: 'var(--ff-text-muted)' }}>
            {t('transactionsCount', { count: sub.transactionCount })}
          </span>
          <span />
        </div>
      ))}
    </>
  )
}

export default function ByCategoryTab({ data }: Props) {
  const { t } = useTranslation('reports')
  const { formatCurrency, formatNumber } = useLocale()
  const isEmpty = data.categories.length === 0

  const pieData = data.categories.slice(0, 10).map((c, i) => ({
    name:       `${c.categoryIcon} ${c.categoryName}`,
    value:      c.amount,
    color:      c.categoryColor || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
    percentage: c.percentage,
  }))

  return (
    <div className="space-y-4">

      {/* Cards de sumário */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div
          className="rounded-2xl p-4"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          <p className="text-xs uppercase tracking-wide mb-1" style={{ color: 'var(--ff-text-muted)' }}>
            {t('byCategory.totalExpenses')}
          </p>
          <p className="text-lg font-semibold" style={{ color: 'var(--ff-expense)' }}>
            {formatCurrency(data.totalExpenses)}
          </p>
        </div>
        <div
          className="rounded-2xl p-4"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          <p className="text-xs uppercase tracking-wide mb-1" style={{ color: 'var(--ff-text-muted)' }}>
            {t('byCategory.totalIncome')}
          </p>
          <p className="text-lg font-semibold" style={{ color: 'var(--ff-income)' }}>
            {formatCurrency(data.totalIncome)}
          </p>
        </div>
      </div>

      {isEmpty ? (
        <div
          className="rounded-2xl p-10 flex flex-col items-center justify-center gap-3"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>
            {t('byCategory.empty')}
          </p>
        </div>
      ) : (
        <>
          {/* Gráfico de donut */}
          <div
            className="rounded-2xl p-5"
            style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
          >
            <div className="mb-4">
              <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
                {t('byCategory.title')}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
                {t('byCategory.subtitle')}
              </p>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={100}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                >
                  {pieData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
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
                <Legend
                  formatter={(value, entry) =>
                    `${value} (${formatNumber((entry?.payload as { percentage?: number } | undefined)?.percentage ?? 0, 1)}%)`
                  }
                  wrapperStyle={{ fontSize: 11, color: 'var(--ff-text-muted)' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Tabela por categoria com subcategorias expansíveis */}
          <div
            className="rounded-2xl overflow-hidden"
            style={{ border: '1px solid var(--ff-border)' }}
          >
            <div
              className="grid px-4 py-2.5 text-xs font-medium"
              style={{
                gridTemplateColumns: '2fr 1fr 1fr 1fr 32px',
                background: 'var(--ff-bg-elevated)',
                color: 'var(--ff-text-muted)',
              }}
            >
              <span>{t('columns.category')}</span>
              <span className="text-right">{t('columns.value')}</span>
              <span className="text-right">{t('columns.percentage')}</span>
              <span className="text-right">{t('columns.transactions')}</span>
              <span />
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--ff-border)' }}>
              {data.categories.map((item, i) => (
                <CategoryRow key={item.categoryId} item={item} index={i} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}