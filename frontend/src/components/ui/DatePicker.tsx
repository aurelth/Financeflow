import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  addDays, addMonths, addYears, endOfMonth, endOfWeek, format, isAfter, isBefore, isSameDay,
  isSameMonth, isValid, parseISO, startOfDay, startOfMonth, startOfWeek,
} from 'date-fns'
import { enUS, es, fr, ptBR } from 'date-fns/locale'
import type { Locale } from 'date-fns'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const LOCALES: Record<string, Locale> = { 'pt-BR': ptBR, 'en-US': enUS, 'es-ES': es, 'fr-FR': fr }

const ISO = 'yyyy-MM-dd'

interface DatePickerProps {
  /** Data em ISO (yyyy-MM-dd) ou '' quando vazio. */
  value:         string
  onChange:      (value: string) => void
  id?:           string
  name?:         string
  disabled?:     boolean
  /** Limites inclusivos, em ISO. */
  min?:          string
  max?:          string
  placeholder?:  string
  /** Mostra o botão "Limpar" no rodapé (para campos opcionais). */
  clearable?:    boolean
  size?:         'md' | 'sm'
  className?:    string
  style?:        CSSProperties
  align?:        'start' | 'center' | 'end'
  'aria-label'?: string
}

function parse(value: string | undefined): Date | null {
  if (!value) return null
  const d = parseISO(value)
  return isValid(d) ? d : null
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * Seletor de data personalizado do FinanceFlow. Substitui o <input type="date"> nativo:
 * calendário no mesmo estilo dos dropdowns, nos 4 idiomas, com navegação por teclado.
 */
export default function DatePicker({
  value,
  onChange,
  id,
  name,
  disabled,
  min,
  max,
  placeholder,
  clearable = false,
  size = 'md',
  className,
  style,
  align = 'start',
  'aria-label': ariaLabel,
}: DatePickerProps) {
  const { t, i18n } = useTranslation('common')
  const locale      = LOCALES[i18n.language] ?? enUS

  const selected = parse(value)
  const minDate  = parse(min)
  const maxDate  = parse(max)

  const [open, setOpen]         = useState(false)
  const [view, setView]         = useState<'days' | 'months'>('days')
  const [cursor, setCursor]     = useState<Date>(() => selected ?? new Date())
  const gridRef                 = useRef<HTMLDivElement>(null)
  const today                   = startOfDay(new Date())

  function handleOpenChange(next: boolean) {
    if (next) {
      setCursor(selected ?? new Date())
      setView('days')
    }
    setOpen(next)
  }

  function isOutOfRange(d: Date) {
    return (!!minDate && isBefore(d, startOfDay(minDate))) || (!!maxDate && isAfter(d, startOfDay(maxDate)))
  }

  function pick(d: Date) {
    if (isOutOfRange(d)) return
    onChange(format(d, ISO))
    setOpen(false)
  }

  const weekStart = locale.options?.weekStartsOn ?? 0

  const days = useMemo(() => {
    const first = startOfWeek(startOfMonth(cursor), { weekStartsOn: weekStart })
    // Sempre 6 semanas: a altura do calendário não "pula" entre meses.
    return Array.from({ length: 42 }, (_, i) => addDays(first, i))
  }, [cursor, weekStart])

  const weekdays = days.slice(0, 7).map(d => capitalize(format(d, 'EEEEEE', { locale }).replace('.', '')))

  // Foco acompanha o dia do cursor (navegação por teclado).
  useEffect(() => {
    if (!open || view !== 'days') return
    gridRef.current?.querySelector<HTMLElement>('[data-cursor="true"]')?.focus({ preventScroll: true })
  }, [open, view, cursor])

  function handleGridKey(e: KeyboardEvent<HTMLDivElement>) {
    const map: Record<string, () => Date> = {
      ArrowLeft:  () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp:    () => addDays(cursor, -7),
      ArrowDown:  () => addDays(cursor, 7),
      PageUp:     () => (e.shiftKey ? addYears(cursor, -1) : addMonths(cursor, -1)),
      PageDown:   () => (e.shiftKey ? addYears(cursor, 1) : addMonths(cursor, 1)),
      Home:       () => startOfWeek(cursor, { weekStartsOn: weekStart }),
      End:        () => endOfWeek(cursor, { weekStartsOn: weekStart }),
    }
    const next = map[e.key]
    if (next) {
      e.preventDefault()
      setCursor(next())
    }
  }

  const triggerLabel = selected ? format(selected, 'P', { locale }) : (placeholder ?? '')
  const iconBtn: CSSProperties = {
    width: '32px', height: '32px', borderRadius: '10px', display: 'flex', alignItems: 'center',
    justifyContent: 'center', color: 'var(--ff-text-secondary)', background: 'transparent',
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          name={name}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={ariaLabel}
          data-value={value}
          disabled={disabled}
          className={`flex w-full min-w-0 items-center gap-2 text-left transition-[border-color,box-shadow] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${className ?? ''}`}
          style={{
            height:       size === 'sm' ? '40px' : '44px',
            background:   'var(--ff-bg-elevated)',
            borderWidth:  '1px',
            borderStyle:  'solid',
            borderColor:  'var(--ff-border)',
            borderRadius: '12px',
            padding:      size === 'sm' ? '0 12px' : '0 14px 0 16px',
            fontSize:     '14px',
            color:        selected ? 'var(--ff-text-primary)' : 'var(--ff-text-muted)',
            cursor:       disabled ? 'not-allowed' : 'pointer',
            ...style,
            ...(open ? { borderColor: 'var(--ff-brand)', boxShadow: '0 0 0 3px color-mix(in srgb, var(--ff-brand) 18%, transparent)' } : null),
          }}
        >
          <CalendarIcon size={16} aria-hidden style={{ flexShrink: 0, color: 'var(--ff-text-muted)' }} />
          <span className="truncate">{triggerLabel}</span>
        </button>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        sideOffset={6}
        collisionPadding={12}
        role="dialog"
        aria-label={t('datePicker.label')}
        className="w-[300px] max-w-[calc(100vw-24px)] gap-0 p-3"
        style={{
          background:   'var(--ff-bg-card)',
          border:       '1px solid var(--ff-border)',
          borderRadius: '16px',
          boxShadow:    'var(--ff-shadow-pop)',
        }}
        onWheel={e => e.stopPropagation()}
        onTouchMove={e => e.stopPropagation()}
        onOpenAutoFocus={e => {
          e.preventDefault()
          if (view === 'days') {
            gridRef.current?.querySelector<HTMLElement>('[data-cursor="true"]')?.focus({ preventScroll: true })
          }
        }}
      >
        {/* Cabeçalho: mês/ano (abre a grade de meses) + setas */}
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView(v => (v === 'days' ? 'months' : 'days'))}
            aria-live="polite"
            className="flex items-center gap-1 rounded-[10px] px-2 py-1 text-sm font-semibold transition-colors hover:bg-[var(--ff-bg-elevated)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ff-brand)]"
            style={{ color: 'var(--ff-text-primary)' }}
          >
            {capitalize(format(cursor, view === 'days' ? 'LLLL yyyy' : 'yyyy', { locale }))}
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={t(view === 'days' ? 'datePicker.prevMonth' : 'datePicker.prevYear')}
              onClick={() => setCursor(c => (view === 'days' ? addMonths(c, -1) : addYears(c, -1)))}
              className="transition-colors hover:bg-[var(--ff-bg-elevated)]"
              style={iconBtn}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              aria-label={t(view === 'days' ? 'datePicker.nextMonth' : 'datePicker.nextYear')}
              onClick={() => setCursor(c => (view === 'days' ? addMonths(c, 1) : addYears(c, 1)))}
              className="transition-colors hover:bg-[var(--ff-bg-elevated)]"
              style={iconBtn}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {view === 'months' ? (
          <div className="grid grid-cols-3 gap-1.5 py-1">
            {Array.from({ length: 12 }, (_, m) => {
              const d       = new Date(cursor.getFullYear(), m, 1)
              const current = selected && isSameMonth(d, selected)
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => { setCursor(new Date(cursor.getFullYear(), m, Math.min(cursor.getDate(), endOfMonth(d).getDate()))); setView('days') }}
                  className="rounded-[10px] py-2.5 text-sm transition-colors hover:bg-[var(--ff-bg-elevated)]"
                  style={{
                    color:      current ? 'var(--ff-brand-ink)' : 'var(--ff-text-primary)',
                    fontWeight: current ? 600 : 400,
                    background: current ? 'color-mix(in srgb, var(--ff-brand) 12%, transparent)' : undefined,
                  }}
                >
                  {capitalize(format(d, 'LLL', { locale }).replace('.', ''))}
                </button>
              )
            })}
          </div>
        ) : (
          <>
            <div className="mb-1 grid grid-cols-7" aria-hidden>
              {weekdays.map((w, i) => (
                <span
                  key={i}
                  className="text-center text-[11px] font-medium uppercase tracking-wide"
                  style={{ color: 'var(--ff-text-muted)', height: '28px', lineHeight: '28px' }}
                >
                  {w}
                </span>
              ))}
            </div>

            <div ref={gridRef} onKeyDown={handleGridKey} className="grid grid-cols-7 gap-y-0.5">
              {days.map(d => {
                const inMonth  = isSameMonth(d, cursor)
                const isSel    = !!selected && isSameDay(d, selected)
                const isToday  = isSameDay(d, today)
                const blocked  = isOutOfRange(d)
                const isCursor = isSameDay(d, cursor)
                return (
                  <button
                    key={d.getTime()}
                    type="button"
                    aria-pressed={isSel}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={format(d, 'PPPP', { locale })}
                    data-cursor={isCursor}
                    data-date={format(d, ISO)}
                    tabIndex={isCursor ? 0 : -1}
                    disabled={blocked}
                    onClick={() => pick(d)}
                    className={`mx-auto flex items-center justify-center text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ff-brand)] ${isSel || blocked ? '' : 'hover:bg-[var(--ff-bg-elevated)]'}`}
                    style={{
                      width:        '36px',
                      height:       '36px',
                      borderRadius: '10px',
                      fontWeight:   isSel || isToday ? 600 : 400,
                      color:        isSel
                        ? 'var(--ff-on-brand)'
                        : isToday
                          ? 'var(--ff-brand-ink)'
                          : inMonth ? 'var(--ff-text-primary)' : 'var(--ff-text-muted)',
                      opacity:      blocked ? 0.35 : inMonth || isSel ? 1 : 0.6,
                      background:   isSel ? 'var(--ff-brand)' : 'transparent',
                      boxShadow:    isToday && !isSel ? 'inset 0 0 0 1.5px var(--ff-brand)' : undefined,
                      cursor:       blocked ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {d.getDate()}
                  </button>
                )
              })}
            </div>
          </>
        )}

        <div className="mt-2 flex items-center justify-between pt-2" style={{ borderTop: '1px solid var(--ff-border)' }}>
          <button
            type="button"
            disabled={isOutOfRange(today)}
            onClick={() => pick(today)}
            className="rounded-[10px] px-2.5 py-1.5 text-sm font-medium transition-colors hover:bg-[var(--ff-bg-elevated)] disabled:opacity-40"
            style={{ color: 'var(--ff-brand-ink)' }}
          >
            {t('datePicker.today')}
          </button>
          {clearable && selected && (
            <button
              type="button"
              onClick={() => { onChange(''); setOpen(false) }}
              className="rounded-[10px] px-2.5 py-1.5 text-sm transition-colors hover:bg-[var(--ff-bg-elevated)]"
              style={{ color: 'var(--ff-text-muted)' }}
            >
              {t('datePicker.clear')}
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
