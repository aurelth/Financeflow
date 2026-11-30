import {
  ComposedChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import type { AnnualSummaryDto } from '../../types/analytics.types'

interface Props { data: AnnualSummaryDto }

const formatCurrency = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const formatK = (v: number) =>
  Math.abs(v) >= 1000 ? `R$ ${(v / 1000).toFixed(0)}k` : `R$ ${v.toFixed(0)}`

function SummaryCard({ label, value, color, sub }: { label: string; value: number; color: string; sub?: string }) {
  return (
    <div
      className="rounded-2xl p-4 flex flex-col gap-1"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <p className="text-xs uppercase tracking-wide" style={{ color: 'var(--ff-text-muted)' }}>{label}</p>
      <p className="text-lg font-semibold" style={{ color }}>{formatCurrency(value)}</p>
      {sub && <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>{sub}</p>}
    </div>
  )
}

export default function AnnualSummaryTab({ data }: Props) {
  const chartData = data.months.map(m => ({
    name:              m.monthName.substring(0, 3),
    Receitas:          m.income,
    Despesas:          m.expenses,
    'Saldo Acumulado': m.cumulativeBalance,
  }))

  return (
    <div className="space-y-4">

      {/* Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <SummaryCard label="Total Receitas"   value={data.totalIncome}            color="var(--ff-income)" />
        <SummaryCard label="Total Despesas"   value={data.totalExpenses}          color="var(--ff-expense)" />
        <SummaryCard label="Saldo Anual"      value={data.netBalance}             color={data.netBalance >= 0 ? 'var(--ff-income)' : 'var(--ff-expense)'} />
        <SummaryCard
          label="Média Mensal"
          value={data.averageMonthlyIncome - data.averageMonthlyExpenses}
          color="var(--ff-text-primary)"
          sub={`R$ ${data.averageMonthlyIncome.toFixed(0)} rec / R$ ${data.averageMonthlyExpenses.toFixed(0)} desp`}
        />
      </div>

      {/* Gráfico anual */}
      <div
        className="rounded-2xl p-5"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="mb-4">
          <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
            Resumo Anual {data.year}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
            Receitas e despesas mensais com saldo acumulado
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
            <Bar yAxisId="bars" dataKey="Receitas" fill="var(--ff-income)" radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar yAxisId="bars" dataKey="Despesas" fill="var(--ff-expense)" radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Line
              yAxisId="line"
              type="monotone"
              dataKey="Saldo Acumulado"
              stroke="var(--ff-brand-ink)"
              strokeWidth={2}
              dot={{ fill: 'var(--ff-brand-ink)', r: 4 }}
              activeDot={{ r: 6 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Tabela mensal */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{ border: '1px solid var(--ff-border)' }}
      >
        <div
          className="grid px-4 py-2.5 text-xs font-medium"
          style={{
            gridTemplateColumns: '1.5fr 1fr 1fr 1fr 1fr',
            background: 'var(--ff-bg-elevated)',
            color: 'var(--ff-text-muted)',
          }}
        >
          <span>Mês</span>
          <span className="text-right">Receitas</span>
          <span className="text-right">Despesas</span>
          <span className="text-right">Saldo</span>
          <span className="text-right">Acumulado</span>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--ff-border)' }}>
          {data.months.map(m => (
            <div
              key={m.month}
              className="grid px-4 py-3 text-sm"
              style={{
                gridTemplateColumns: '1.5fr 1fr 1fr 1fr 1fr',
                background: 'var(--ff-bg-card)',
              }}
            >
              <span style={{ color: 'var(--ff-text-primary)' }}>{m.monthName}</span>
              <span className="text-right" style={{ color: 'var(--ff-income)' }}>{formatCurrency(m.income)}</span>
              <span className="text-right" style={{ color: 'var(--ff-expense)' }}>{formatCurrency(m.expenses)}</span>
              <span className="text-right" style={{ color: m.balance >= 0 ? 'var(--ff-income)' : 'var(--ff-expense)' }}>
                {formatCurrency(m.balance)}
              </span>
              <span className="text-right" style={{ color: m.cumulativeBalance >= 0 ? 'var(--ff-income)' : 'var(--ff-expense)' }}>
                {formatCurrency(m.cumulativeBalance)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}