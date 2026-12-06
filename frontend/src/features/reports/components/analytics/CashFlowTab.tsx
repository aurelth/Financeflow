import {
  ComposedChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import type { CashFlowDto } from '../../types/analytics.types'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'

interface Props { data: CashFlowDto }

function SummaryCard({ label, value, color }: { label: string; value: number; color: string }) {
  const { formatCurrency } = useLocale()
  return (
    <div
      className="rounded-2xl p-4 flex flex-col gap-1"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <p className="text-xs uppercase tracking-wide" style={{ color: 'var(--ff-text-muted)' }}>{label}</p>
      <p className="text-lg font-semibold" style={{ color }}>
        {formatCurrency(value)}
      </p>
    </div>
  )
}

export default function CashFlowTab({ data }: Props) {
  const { t } = useTranslation('reports')
  const { formatCurrency, formatCurrencyCompact: formatK } = useLocale()

  const chartData = data.periods.map(p => ({
    name:       p.label,
    income:     p.income,
    expenses:   p.expenses,
    cumulative: p.cumulativeBalance,
  }))

  return (
    <div className="space-y-4">

      {/* Cards de sumário */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard label={t('cashFlow.totalIncome')}  value={data.totalIncome}   color="var(--ff-income)" />
        <SummaryCard label={t('cashFlow.totalExpenses')}  value={data.totalExpenses} color="var(--ff-expense)" />
        <SummaryCard label={t('cashFlow.netBalance')}   value={data.netBalance}    color={data.netBalance >= 0 ? 'var(--ff-income)' : 'var(--ff-expense)'} />
      </div>

      {/* Gráfico combinado — barras + linha */}
      <div
        className="rounded-2xl p-5"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="mb-4">
          <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
            {t('cashFlow.title')}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
            {data.groupBy === 'day' ? t('cashFlow.subtitleDay') : t('cashFlow.subtitleMonth')}
          </p>
        </div>

        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--ff-chart-grid)" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }}
              axisLine={{ stroke: 'var(--ff-border)' }}
              tickLine={false}
            />
            <YAxis
              yAxisId="bars"
              tickFormatter={formatK}
              tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={60}
            />
            <YAxis
              yAxisId="line"
              orientation="right"
              tickFormatter={formatK}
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
            <Bar yAxisId="bars" dataKey="income" name={t('series.income')} fill="var(--ff-income)" radius={[4, 4, 0, 0]} maxBarSize={32} />
            <Bar yAxisId="bars" dataKey="expenses" name={t('series.expenses')} fill="var(--ff-expense)" radius={[4, 4, 0, 0]} maxBarSize={32} />
            <Line
              yAxisId="line"
              type="monotone"
              dataKey="cumulative"
              name={t('series.cumulative')}
              stroke="var(--ff-brand-ink)"
              strokeWidth={2}
              dot={{ fill: 'var(--ff-brand-ink)', r: 4 }}
              activeDot={{ r: 6 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Tabela de períodos */}
      <div
        className="rounded-2xl overflow-x-auto"
        style={{ border: '1px solid var(--ff-border)' }}
      >
       <div className="min-w-[560px]">
        <div
          className="grid grid-cols-5 px-4 py-2.5 text-xs font-medium"
          style={{ background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-muted)', gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr' }}
        >
          <span>{t('columns.period')}</span>
          <span className="text-right">{t('columns.income')}</span>
          <span className="text-right">{t('columns.expenses')}</span>
          <span className="text-right">{t('columns.balance')}</span>
          <span className="text-right">{t('columns.cumulative')}</span>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--ff-border)' }}>
          {data.periods.map((p, i) => (
            <div
              key={i}
              className="grid grid-cols-5 px-4 py-3 text-sm"
              style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr', background: 'var(--ff-bg-card)' }}
            >
              <span style={{ color: 'var(--ff-text-primary)' }}>{p.label}</span>
              <span className="text-right" style={{ color: 'var(--ff-income)' }}>{formatCurrency(p.income)}</span>
              <span className="text-right" style={{ color: 'var(--ff-expense)' }}>{formatCurrency(p.expenses)}</span>
              <span className="text-right" style={{ color: p.balance >= 0 ? 'var(--ff-income)' : 'var(--ff-expense)' }}>
                {formatCurrency(p.balance)}
              </span>
              <span className="text-right" style={{ color: p.cumulativeBalance >= 0 ? 'var(--ff-income)' : 'var(--ff-expense)' }}>
                {formatCurrency(p.cumulativeBalance)}
              </span>
            </div>
          ))}
        </div>
       </div>
      </div>
    </div>
  )
}