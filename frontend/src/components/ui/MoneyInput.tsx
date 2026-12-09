import { useId, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, CSSProperties } from 'react'
import { getNativeCurrencySymbol } from '@/lib/format'
import {
  formatMoney,
  formatMoneyValue,
  getMoneyFormat,
  padMoney,
  parseMoneyText,
  parsePastedMoney,
} from '@/lib/money'
import { useLocale } from '@/hooks/useLocale'

interface MoneyInputProps {
  /** Valor em número (2 casas decimais). */
  value:           number
  onChange:        (value: number) => void
  id?:             string
  /** Rótulo do campo. Quando omitido, o campo fica sem rótulo (use `aria-label`). */
  label?:          string
  /** Texto do interruptor ao lado do rótulo ("Negativo"). */
  negativeLabel?:  string
  /** Nome acessível do interruptor ("Saldo negativo"). Por padrão, o próprio `negativeLabel`. */
  negativeAriaLabel?: string
  /** Mostra o interruptor de valor negativo e aceita o "-" digitado. Padrão: true. */
  allowNegative?:  boolean
  /** Moeda do símbolo fixo à esquerda. Padrão: a moeda do perfil. */
  currency?:       string
  disabled?:       boolean
  'aria-label'?:   string
  'aria-describedby'?: string
  style?:          CSSProperties
}

const labelStyle: CSSProperties = {
  display:       'block',
  fontSize:      '11px',
  fontWeight:    500,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color:         'var(--ff-text-muted)',
}

/**
 * Campo de valor em dinheiro. É um campo de texto comum (sem as setas do type="number"):
 * formata os separadores de milhar e decimal do idioma enquanto a pessoa digita, aceita apagar
 * tudo (ao sair vira 0,00), seleciona o valor ao focar, entende valores colados ("R$ 3.617,39",
 * "3617.39", "3,617.39") e permite valor negativo pelo "-" ou pelo interruptor "Negativo"
 * (o teclado numérico do celular não tem o sinal de menos).
 */
export default function MoneyInput({
  value,
  onChange,
  id,
  label,
  negativeLabel,
  negativeAriaLabel,
  allowNegative = true,
  currency,
  disabled = false,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
  style,
}: MoneyInputProps) {
  const locale  = useLocale()
  const autoId  = useId()
  const inputId = id ?? autoId
  const cfg     = useMemo(() => getMoneyFormat(locale.language), [locale.language])
  const symbol  = getNativeCurrencySymbol(currency ?? locale.currency)

  const [text, setText]         = useState(() => formatMoneyValue(value, cfg))
  const [synced, setSynced]     = useState({ value, cfg })
  const seqRef                  = useRef(0)

  // Valor ou idioma mudaram por fora (desfazer, trocar de idioma): reescreve o texto do campo.
  // O que a própria pessoa digita não passa por aqui, pois o texto já corresponde ao valor.
  if (synced.value !== value || synced.cfg !== cfg) {
    setSynced({ value, cfg })
    if (synced.cfg !== cfg || parseMoneyText(text, cfg) !== value) {
      setText(formatMoneyValue(value, cfg))
    }
  }

  const negative = text.charAt(0) === '-'

  function commit(next: string) {
    setText(next)
    onChange(parseMoneyText(next, cfg))
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const el   = e.target
    const ne   = e.nativeEvent as InputEvent
    let raw    = el.value
    let caret  = el.selectionStart ?? raw.length
    let typed  = ne.data && ne.data.length === 1 ? ne.data : null

    // Colar: só a parte inserida é interpretada ("R$ 3.617,39" → "3617,39")
    if (ne.inputType === 'insertFromPaste' || ne.inputType === 'insertFromDrop') {
      const common = Math.min(text.length, raw.length)
      let start = 0
      let end   = 0
      while (start < common && text.charAt(start) === raw.charAt(start)) start++
      while (end < common - start && text.charAt(text.length - 1 - end) === raw.charAt(raw.length - 1 - end)) end++

      const inserted = parsePastedMoney(raw.slice(start, raw.length - end), cfg)
      raw   = raw.slice(0, start) + inserted + raw.slice(raw.length - end)
      caret = start + inserted.length
      typed = null
    }

    if (!allowNegative) raw = raw.replace(/[-−]/g, '')

    const result = formatMoney(raw, caret, cfg, typed)
    commit(result.text)

    // O React devolve o cursor ao fim quando o texto muda (ou volta ao valor anterior quando
    // a tecla é ignorada); recoloca no ponto certo depois que ele termina de atualizar o campo.
    const seq = ++seqRef.current
    Promise.resolve().then(() => {
      if (seq !== seqRef.current) return
      try { el.setSelectionRange(result.caret, result.caret) } catch { /* campo já desmontado */ }
    })
  }

  function handleFocus(e: React.FocusEvent<HTMLInputElement>) {
    const el = e.target
    setTimeout(() => { try { el.select() } catch { /* campo já desmontado */ } }, 0)
  }

  function handleBlur() {
    commit(padMoney(text, cfg))
  }

  function toggleNegative() {
    commit(negative ? text.slice(1) : `-${text}`)
  }

  const showSwitch = allowNegative && !!negativeLabel

  return (
    <div style={style}>
      {(label || showSwitch) && (
        <div className="flex items-center justify-between gap-2" style={{ marginBottom: '6px', minHeight: '16px' }}>
          {label ? <label htmlFor={inputId} style={labelStyle}>{label}</label> : <span />}
          {showSwitch && (
            <button
              type="button"
              role="switch"
              aria-checked={negative}
              aria-label={negativeAriaLabel ?? negativeLabel}
              disabled={disabled}
              onClick={toggleNegative}
              className="flex items-center gap-1.5 bg-transparent border-0 text-[11px] font-medium disabled:opacity-50"
              style={{ color: 'var(--ff-text-muted)', padding: '12px 4px', margin: '-12px -4px' }}
            >
              <span>{negativeLabel}</span>
              <span
                aria-hidden="true"
                className="relative block rounded-full transition-colors"
                style={{
                  width:      '28px',
                  height:     '16px',
                  background: negative ? 'var(--ff-expense)' : 'var(--ff-border-strong)',
                }}
              >
                <span
                  className="absolute block rounded-full bg-white transition-[left]"
                  style={{ top: '2px', left: negative ? '14px' : '2px', width: '12px', height: '12px' }}
                />
              </span>
            </button>
          )}
        </div>
      )}

      <div
        className="flex items-center gap-2 transition-colors focus-within:border-[var(--ff-brand)]"
        style={{
          height:       '44px',
          padding:      '0 16px',
          background:   'var(--ff-bg-elevated)',
          border:       '1px solid var(--ff-border)',
          borderRadius: '12px',
          opacity:      disabled ? 0.6 : 1,
        }}
      >
        <span aria-hidden="true" className="flex-shrink-0 text-sm" style={{ color: 'var(--ff-text-muted)' }}>
          {symbol}
        </span>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={`0${cfg.dec}00`}
          value={text}
          disabled={disabled}
          aria-label={label ? undefined : ariaLabel}
          aria-describedby={describedBy}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          className="min-w-0 flex-1 bg-transparent border-0 outline-none p-0 text-sm"
          style={{
            color:              negative ? 'var(--ff-expense)' : 'var(--ff-text-primary)',
            fontVariantNumeric: 'tabular-nums',
          }}
        />
      </div>
    </div>
  )
}
