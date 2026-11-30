import {
  LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import type { BalanceEvolution } from '../types/dashboard.types'

interface LineChartCardProps {
  data: BalanceEvolution[]
}

const formatCurrency = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const formatDate = (date: string) => {
  const [, , day] = date.split('-')
  return `Dia ${parseInt(day)}`
}

// Estilos do tooltip e grid com tokens da nova paleta
export default function LineChartCard({ data }: LineChartCardProps) {
  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <div className="mb-4">
        <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
          Evolução do Saldo
        </h3>
        <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
          Saldo acumulado dia a dia no mês
        </p>
      </div>

      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--ff-chart-grid)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatDate}
            tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--ff-border)' }}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tickFormatter={v => `R$ ${(v / 1000).toFixed(0)}k`}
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
            labelStyle={{ color: 'var(--ff-text-secondary)', marginBottom: 4 }}
            labelFormatter={(label) => formatDate(String(label))}
            formatter={(value, name) => [
              formatCurrency(Number(value)),
              name === 'balance' ? 'Saldo' : name === 'income' ? 'Receita' : 'Despesa',
            ]}
          />
          <Legend
            formatter={(value) =>
              value === 'balance' ? 'Saldo' : value === 'income' ? 'Receita' : 'Despesa'
            }
            wrapperStyle={{ fontSize: 12, color: 'var(--ff-text-muted)' }}
          />
          <Line
            type="monotone"
            dataKey="balance"
            stroke="var(--ff-brand-ink)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: 'var(--ff-brand-ink)' }}
          />
          <Line
            type="monotone"
            dataKey="income"
            stroke="var(--ff-income)"
            strokeWidth={1.5}
            dot={false}
            strokeDasharray="4 4"
            activeDot={{ r: 3, fill: 'var(--ff-income)' }}
          />
          <Line
            type="monotone"
            dataKey="expenses"
            stroke="var(--ff-expense)"
            strokeWidth={1.5}
            dot={false}
            strokeDasharray="4 4"
            activeDot={{ r: 3, fill: 'var(--ff-expense)' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}