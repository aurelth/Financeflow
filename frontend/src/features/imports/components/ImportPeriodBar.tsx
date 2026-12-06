import { CalendarRange } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import DatePicker from '@/components/ui/DatePicker'
import {
  periodRange,
  type ImportPeriod,
  type PeriodBounds,
  type PeriodMonth,
} from '../lib/importPeriod'

interface Props {
  months:   PeriodMonth[]
  bounds:   PeriodBounds
  total:    number
  period:   ImportPeriod
  onChange: (period: ImportPeriod) => void
}

function Chip({
  label,
  count,
  active,
  onClick,
}: {
  label:   string
  count:   number
  active:  boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors"
      style={{
        background:  active ? 'color-mix(in srgb, var(--ff-brand) 12%, transparent)' : 'var(--ff-bg-elevated)',
        color:       active ? 'var(--ff-brand-ink)' : 'var(--ff-text-secondary)',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: active ? 'var(--ff-brand)' : 'var(--ff-border)',
      }}
    >
      {label}
      <span style={{ opacity: 0.75, fontWeight: 400 }}>· {count}</span>
    </button>
  )
}

/**
 * Barra de período do preview: aparece quando o arquivo traz lançamentos de mais de um mês
 * (fatura de cartão que mistura setembro, outubro e novembro, por exemplo). Escolher um mês ou um
 * intervalo deixa marcadas só as linhas desse período; as outras saem da importação.
 */
export default function ImportPeriodBar({ months, bounds, total, period, onChange }: Props) {
  const { t } = useTranslation('imports')
  const range = periodRange(period, bounds)

  return (
    <div
      role="group"
      aria-label={t('period.group')}
      data-testid="import-period-bar"
      className="space-y-3 rounded-xl px-4 py-3"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <p className="flex items-start gap-2 text-xs" style={{ color: 'var(--ff-text-muted)' }}>
        <CalendarRange size={14} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--ff-brand-ink)' }} />
        <span>
          {t('period.introBefore')}{' '}
          <strong style={{ color: 'var(--ff-text-primary)', fontWeight: 500 }}>
            {t('period.months', { count: months.length })}
          </strong>
          . {t('period.introAfter')}
        </span>
      </p>

      <div className="flex flex-wrap gap-2">
        <Chip
          label={t('period.all')}
          count={total}
          active={period.mode === 'all'}
          onClick={() => onChange({ mode: 'all' })}
        />
        {months.map(m => (
          <Chip
            key={m.key}
            label={m.label}
            count={m.count}
            active={period.mode === 'month' && period.key === m.key}
            onClick={() => onChange({ mode: 'month', key: m.key })}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>{t('period.orRange')}</span>
        <div className="w-[150px]">
          <DatePicker
            size="sm"
            aria-label={t('period.start')}
            value={range.from}
            min={bounds.min}
            max={range.to}
            onChange={from => from && onChange({ mode: 'range', from, to: range.to })}
          />
        </div>
        <span className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>{t('period.to')}</span>
        <div className="w-[150px]">
          <DatePicker
            size="sm"
            aria-label={t('period.end')}
            value={range.to}
            min={range.from}
            max={bounds.max}
            onChange={to => to && onChange({ mode: 'range', from: range.from, to })}
          />
        </div>
      </div>
    </div>
  )
}
