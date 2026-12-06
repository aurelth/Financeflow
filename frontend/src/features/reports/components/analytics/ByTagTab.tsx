import {
  BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import type { ReportByTagDto } from '../../types/analytics.types'
import { Cell } from 'recharts'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'

interface Props { data: ReportByTagDto }

const TAG_COLORS = [
  'var(--ff-chart-1)', 'var(--ff-chart-2)', 'var(--ff-chart-3)', 'var(--ff-chart-4)', 'var(--ff-chart-5)',
  'var(--ff-chart-6)', 'var(--ff-chart-7)', 'var(--ff-chart-8)', 'var(--ff-brand)', 'var(--ff-income)',
]

export default function ByTagTab({ data }: Props) {
  const { t } = useTranslation('reports')
  const { formatCurrency, formatCurrencyCompact: formatK, formatNumber } = useLocale()
  const isEmpty = data.tags.length === 0

  const chartData = data.tags.slice(0, 15).map(item => ({
    name:   item.tag,
    amount: item.amount,
  }))

  return (
    <div className="space-y-4">

      {/* Card de sumário */}
      <div
        className="rounded-2xl p-4"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <p className="text-xs uppercase tracking-wide mb-1" style={{ color: 'var(--ff-text-muted)' }}>
          {t('byTag.total')}
        </p>
        <p className="text-lg font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
          {formatCurrency(data.totalAmount)}
        </p>
      </div>

      {isEmpty ? (
        <div
          className="rounded-2xl p-10 flex flex-col items-center justify-center gap-3"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>
            {t('byTag.empty')}
          </p>
        </div>
      ) : (
        <>
          {/* Gráfico de barras horizontais */}
          <div
            className="rounded-2xl p-5"
            style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
          >
            <div className="mb-4">
              <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
                {t('byTag.title')}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
                {t('byTag.subtitle')}
              </p>
            </div>
            <ResponsiveContainer width="100%" height={Math.max(200, chartData.length * 40)}>
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 5, right: 10, left: 60, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ff-chart-grid)" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={formatK}
                  tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fill: 'var(--ff-text-secondary)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={55}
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
                <Bar dataKey="amount" name={t('columns.value')} radius={[0, 4, 4, 0]} maxBarSize={24}>
                  {chartData.map((_, i) => (
                    <Cell key={i} fill={TAG_COLORS[i % TAG_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Tabela de tags */}
          <div
            className="rounded-2xl overflow-hidden"
            style={{ border: '1px solid var(--ff-border)' }}
          >
            <div
              className="grid px-4 py-2.5 text-xs font-medium"
              style={{
                gridTemplateColumns: '1fr 1fr 1fr 1fr',
                background: 'var(--ff-bg-elevated)',
                color: 'var(--ff-text-muted)',
              }}
            >
              <span>{t('columns.tag')}</span>
              <span className="text-right">{t('columns.value')}</span>
              <span className="text-right">{t('columns.percentage')}</span>
              <span className="text-right">{t('columns.transactions')}</span>
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--ff-border)' }}>
              {data.tags.map((item, i) => (
                <div
                  key={item.tag}
                  className="grid px-4 py-3 text-sm"
                  style={{
                    gridTemplateColumns: '1fr 1fr 1fr 1fr',
                    background: 'var(--ff-bg-card)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ background: TAG_COLORS[i % TAG_COLORS.length] }}
                    />
                    <span style={{ color: 'var(--ff-text-primary)' }}>{item.tag}</span>
                  </div>
                  <span className="text-right" style={{ color: 'var(--ff-text-primary)' }}>
                    {formatCurrency(item.amount)}
                  </span>
                  <span className="text-right" style={{ color: 'var(--ff-text-muted)' }}>
                    {formatNumber(item.percentage, 1)}%
                  </span>
                  <span className="text-right" style={{ color: 'var(--ff-text-muted)' }}>
                    {t('transactionsCount', { count: item.transactionCount })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}