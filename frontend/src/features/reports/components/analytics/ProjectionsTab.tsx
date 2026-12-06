import {
  ComposedChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  ReferenceLine,
} from 'recharts'
import type { ProjectionsDto, ProjectionMonthDto } from '../../types/analytics.types'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'

interface Props { data: ProjectionsDto }

function MonthRow({ m, isProjected }: { m: ProjectionMonthDto; isProjected: boolean }) {
  const { t } = useTranslation('reports')
  const { formatCurrency, formatMonthName } = useLocale()
  return (
    <div
      className="grid px-4 py-3 text-sm"
      style={{
        gridTemplateColumns: '1.5fr 1fr 1fr 1fr',
        background: isProjected ? 'color-mix(in srgb, var(--ff-scheduled) 4%, transparent)' : 'var(--ff-bg-card)',
      }}
    >
      <div className="flex items-center gap-2">
        <span style={{ color: 'var(--ff-text-primary)' }}>
          {formatMonthName(m.month)}/{m.year}
        </span>
        {isProjected && (
          <span
            className="px-1.5 py-0.5 rounded text-xs"
            style={{ background: 'color-mix(in srgb, var(--ff-transfer) 15%, transparent)', color: 'var(--ff-transfer)' }}
          >
            {t('projections.projected')}
          </span>
        )}
      </div>
      <span className="text-right" style={{ color: 'var(--ff-income)' }}>{formatCurrency(m.income)}</span>
      <span className="text-right" style={{ color: 'var(--ff-expense)' }}>{formatCurrency(m.expenses)}</span>
      <span className="text-right" style={{ color: m.balance >= 0 ? 'var(--ff-income)' : 'var(--ff-expense)' }}>
        {formatCurrency(m.balance)}
      </span>
    </div>
  )
}

export default function ProjectionsTab({ data }: Props) {
  const { t } = useTranslation('reports')
  const { formatCurrency, formatCurrencyCompact: formatK, formatMonthShort } = useLocale()
  // Combina histórico + projecções para o gráfico
  const allMonths = [...data.historical, ...data.projected]

  const chartData = allMonths.map(m => ({
    name:              `${formatMonthShort(m.month)}/${m.year}`,
    income:            !m.isProjected ? m.income    : undefined,
    expenses:          !m.isProjected ? m.expenses  : undefined,
    projectedIncome:   m.isProjected ? m.income     : undefined,
    projectedExpenses: m.isProjected ? m.expenses   : undefined,
    balance:           m.balance,
    isProjected:       m.isProjected,
  }))

  // Índice onde começa a projecção — para a linha de referência
  const projectionStartIndex = data.historical.length

  // Médias do histórico para referência
  const avgIncome   = data.historical.length > 0
    ? data.historical.reduce((s, m) => s + m.income, 0)   / data.historical.length
    : 0
  const avgExpenses = data.historical.length > 0
    ? data.historical.reduce((s, m) => s + m.expenses, 0) / data.historical.length
    : 0

  return (
    <div className="space-y-4">

      {/* Cards de contexto */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div
          className="rounded-2xl p-4"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          <p className="text-xs uppercase tracking-wide mb-1" style={{ color: 'var(--ff-text-muted)' }}>
            {t('projections.monthsAnalysed')}
          </p>
          <p className="text-lg font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
            {data.monthsAnalysed}
          </p>
        </div>
        <div
          className="rounded-2xl p-4"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          <p className="text-xs uppercase tracking-wide mb-1" style={{ color: 'var(--ff-text-muted)' }}>
            {t('projections.monthsProjected')}
          </p>
          <p className="text-lg font-semibold" style={{ color: 'var(--ff-transfer)' }}>
            {data.monthsAhead}
          </p>
        </div>
        <div
          className="rounded-2xl p-4"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          <p className="text-xs uppercase tracking-wide mb-1" style={{ color: 'var(--ff-text-muted)' }}>
            {t('projections.avgIncome')}
          </p>
          <p className="text-lg font-semibold" style={{ color: 'var(--ff-income)' }}>
            {formatCurrency(avgIncome)}
          </p>
        </div>
        <div
          className="rounded-2xl p-4"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          <p className="text-xs uppercase tracking-wide mb-1" style={{ color: 'var(--ff-text-muted)' }}>
            {t('projections.avgExpenses')}
          </p>
          <p className="text-lg font-semibold" style={{ color: 'var(--ff-expense)' }}>
            {formatCurrency(avgExpenses)}
          </p>
        </div>
      </div>

      {/* Nota explicativa */}
      <div
        className="flex items-start gap-3 px-4 py-3 rounded-xl text-xs"
        style={{ background: 'color-mix(in srgb, var(--ff-scheduled) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-scheduled) 20%, transparent)', color: 'var(--ff-transfer)' }}
      >
        <span className="text-base">✦</span>
        <span>
          {t('projections.note')}
        </span>
      </div>

      {/* Gráfico combinado histórico + projecção */}
      <div
        className="rounded-2xl p-5"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="mb-4">
          <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
            {t('projections.title')}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
            {t('projections.subtitle')}
          </p>
        </div>

        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--ff-chart-grid)" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: 'var(--ff-text-muted)', fontSize: 10 }}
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
              formatter={(value, name) => [
                value !== undefined ? formatCurrency(Number(value)) : '—',
                name,
              ]}
            />
            <Legend wrapperStyle={{ fontSize: 11, color: 'var(--ff-text-muted)' }} />

            {/* Linha de separação histórico/projecção */}
            {projectionStartIndex > 0 && projectionStartIndex < chartData.length && (
              <ReferenceLine
                yAxisId="bars"
                x={chartData[projectionStartIndex]?.name}
                stroke="var(--ff-brand-ink)"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{ value: t('projections.marker'), fill: 'var(--ff-transfer)', fontSize: 10, position: 'top' }}
              />
            )}

            {/* Barras históricas */}
            <Bar yAxisId="bars" dataKey="income"            name={t('series.income')} fill="var(--ff-income)" radius={[4,4,0,0]} maxBarSize={24} />
            <Bar yAxisId="bars" dataKey="expenses"          name={t('series.expenses')} fill="var(--ff-expense)" radius={[4,4,0,0]} maxBarSize={24} />

            {/* Barras projectadas — mais transparentes */}
            <Bar yAxisId="bars" dataKey="projectedIncome"   name={t('series.projectedIncome')} fill="var(--ff-income)" fillOpacity={0.4} radius={[4,4,0,0]} maxBarSize={24} />
            <Bar yAxisId="bars" dataKey="projectedExpenses" name={t('series.projectedExpenses')} fill="var(--ff-expense)" fillOpacity={0.4} radius={[4,4,0,0]} maxBarSize={24} />

            {/* Linha de saldo */}
            <Line
              yAxisId="line"
              type="monotone"
              dataKey="balance"
              name={t('series.balance')}
              stroke="var(--ff-brand-ink)"
              strokeWidth={2}
              strokeDasharray="0"
              dot={(props: { cx?: number; cy?: number; payload?: { isProjected?: boolean } }) => {
                const { cx, cy } = props
                const projected = !!props.payload?.isProjected
                return (
                  <circle
                    key={`dot-${cx}-${cy}`}
                    cx={cx}
                    cy={cy}
                    r={projected ? 5 : 4}
                    fill={projected ? 'var(--ff-transfer)' : 'var(--ff-brand-ink)'}
                    stroke={projected ? 'var(--ff-brand-ink)' : 'none'}
                    strokeWidth={projected ? 1.5 : 0}
                    strokeDasharray={projected ? '3 2' : '0'}
                  />
                )
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Tabela combinada */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{ border: '1px solid var(--ff-border)' }}
      >
        <div
          className="grid px-4 py-2.5 text-xs font-medium"
          style={{
            gridTemplateColumns: '1.5fr 1fr 1fr 1fr',
            background: 'var(--ff-bg-elevated)',
            color: 'var(--ff-text-muted)',
          }}
        >
          <span>{t('columns.month')}</span>
          <span className="text-right">{t('columns.income')}</span>
          <span className="text-right">{t('columns.expenses')}</span>
          <span className="text-right">{t('columns.balance')}</span>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--ff-border)' }}>
          {data.historical.map(m => (
            <MonthRow key={`h-${m.year}-${m.month}`} m={m} isProjected={false} />
          ))}
          {data.projected.map(m => (
            <MonthRow key={`p-${m.year}-${m.month}`} m={m} isProjected={true} />
          ))}
        </div>
      </div>
    </div>
  )
}