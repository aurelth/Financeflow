import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export interface SelectOption {
  value:     string
  label:     string
  /** Ícone opcional exibido antes do rótulo (herda a cor da opção). */
  icon?:     ReactNode
  /** Cor do ícone e do rótulo (ex.: 'var(--ff-income)'). Sem cor, usa o texto padrão. */
  color?:    string
  disabled?: boolean
  /** Título de grupo exibido acima da primeira opção do grupo. */
  group?:    string
  /** Opção filha de outra (ex.: subcategoria): aparece recuada, com um canto indicando o vínculo. */
  indent?:   boolean
  /** Texto do gatilho quando esta opção está escolhida (ex.: "Casa › Condomínio"). Sem ele, usa `label`. */
  triggerLabel?: string
  /**
   * Cor da própria opção (ex.: a cor da conta), aplicada só quando ela está escolhida: tinge o fundo e a borda do
   * gatilho e a linha da lista e acende uma bolinha na cor. O texto continua na cor normal, em negrito.
   * Sem estar escolhida, a opção fica como qualquer outra.
   */
  accent?: string
}

interface SelectProps {
  value:             string
  onChange:          (value: string) => void
  options:           SelectOption[]
  placeholder?:      string
  id?:               string
  name?:             string
  disabled?:         boolean
  /** md = 44px (formulários) · sm = 40px (filtros) · xs = 32px (linhas de tabela). */
  size?:             'md' | 'sm' | 'xs'
  className?:        string
  /** Estilo extra do botão (gatilho). */
  style?:            CSSProperties
  align?:            'start' | 'center' | 'end'
  /**
   * Conteúdo fixo abaixo da lista (ex.: uma caixinha que muda o efeito da escolha). É chamada só com o menu aberto;
   * devolver null/false não mostra o rodapé. Com rodapé, o Tab sai da lista para ele em vez de fechar o menu.
   */
  renderFooter?:     () => ReactNode
  /** Avisa quando o menu abre ou fecha (por clique, teclado ou ao escolher uma opção). */
  onOpenChange?:     (open: boolean) => void
  'aria-label'?:     string
  'aria-labelledby'?: string
}

const HEIGHT = { md: '44px', sm: '40px', xs: '32px' } as const

/**
 * Dropdown personalizado do FinanceFlow. Substitui o <select> nativo em toda a aplicação:
 * mesmo visual no Windows, macOS, iOS e Android, e idêntico nos temas claro e escuro.
 * O gatilho é um `button role="combobox"` e a lista usa `role="listbox"` / `role="option"`.
 */
export default function Select({
  value,
  onChange,
  options,
  placeholder,
  id,
  name,
  disabled,
  size = 'md',
  className,
  style,
  align = 'start',
  renderFooter,
  onOpenChange,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: SelectProps) {
  const [open, setOpen]           = useState(false)
  const [activeIndex, setActive]  = useState(-1)
  const listRef                   = useRef<HTMLDivElement>(null)
  const typeahead                 = useRef({ text: '', timer: 0 as unknown as ReturnType<typeof setTimeout> })
  const uid                       = useId()

  const selectedIndex = useMemo(() => options.findIndex(o => o.value === value), [options, value])
  const selected      = selectedIndex >= 0 ? options[selectedIndex] : undefined
  const accent        = selected?.accent
  const footer        = open ? renderFooter?.() : null

  function firstEnabled(from: number, step: 1 | -1) {
    for (let i = from; i >= 0 && i < options.length; i += step) {
      if (!options[i].disabled) return i
    }
    return -1
  }

  function changeOpen(next: boolean) {
    setOpen(next)
    onOpenChange?.(next)
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      setActive(selectedIndex >= 0 && !options[selectedIndex].disabled ? selectedIndex : firstEnabled(0, 1))
    }
    changeOpen(next)
  }

  function choose(index: number) {
    const option = options[index]
    if (!option || option.disabled) return
    onChange(option.value)
    changeOpen(false)
  }

  function move(step: 1 | -1) {
    const from = activeIndex < 0 ? (step === 1 ? 0 : options.length - 1) : activeIndex + step
    const next = firstEnabled(from, step)
    if (next >= 0) setActive(next)
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); move(1);  return
      case 'ArrowUp':   e.preventDefault(); move(-1); return
      case 'Home':      e.preventDefault(); setActive(firstEnabled(0, 1)); return
      case 'End':       e.preventDefault(); setActive(firstEnabled(options.length - 1, -1)); return
      case 'Enter':
      case ' ':
        e.preventDefault()
        choose(activeIndex)
        return
      case 'Tab':
        // Com rodapé, o Tab segue o fluxo normal e cai nele; sem rodapé, fecha o menu
        if (!footer) changeOpen(false)
        return
    }

    // Busca por digitação: "pe" salta para "Pendente".
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      clearTimeout(typeahead.current.timer)
      typeahead.current.text += e.key.toLowerCase()
      typeahead.current.timer = setTimeout(() => { typeahead.current.text = '' }, 600)
      const found = options.findIndex(o => !o.disabled && o.label.toLowerCase().startsWith(typeahead.current.text))
      if (found >= 0) setActive(found)
    }
  }

  useEffect(() => {
    if (!open || activeIndex < 0) return
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
    el?.scrollIntoView?.({ block: 'nearest' })
  }, [open, activeIndex])

  useEffect(() => () => clearTimeout(typeahead.current.timer), [])

  const listId = `${uid}-list`

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          name={name}
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listId : undefined}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          data-value={value}
          disabled={disabled}
          className={`flex w-full items-center justify-between gap-2 text-left transition-[border-color,box-shadow] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${className ?? ''}`}
          style={{
            height:       HEIGHT[size],
            background:   'var(--ff-bg-elevated)',
            borderWidth:  '1px',
            borderStyle:  'solid',
            borderColor:  'var(--ff-border)',
            borderRadius: size === 'xs' ? '8px' : '12px',
            padding:      size === 'md' ? '0 14px 0 16px' : size === 'sm' ? '0 12px' : '0 8px 0 10px',
            fontSize:     size === 'xs' ? '12px' : '14px',
            color:        selected ? (selected.color ?? 'var(--ff-text-primary)') : 'var(--ff-text-muted)',
            cursor:       disabled ? 'not-allowed' : 'pointer',
            ...(accent ? {
              background:  `color-mix(in srgb, ${accent} 14%, var(--ff-bg-card))`,
              borderColor: `color-mix(in srgb, ${accent} 55%, var(--ff-border))`,
              fontWeight:  600,
            } : null),
            ...style,
            ...(open ? {
              borderColor: accent ?? 'var(--ff-brand)',
              boxShadow:   `0 0 0 3px color-mix(in srgb, ${accent ?? 'var(--ff-brand)'} 18%, transparent)`,
            } : null),
          }}
        >
          <span className="flex min-w-0 items-center gap-2">
            {accent && <span aria-hidden data-testid="select-accent-dot" className="flex-shrink-0 rounded-full" style={{ width: 9, height: 9, background: accent }} />}
            {selected?.icon && <span className="flex flex-shrink-0 items-center">{selected.icon}</span>}
            <span className="truncate" title={selected ? (selected.triggerLabel ?? selected.label) : undefined}>
              {selected ? (selected.triggerLabel ?? selected.label) : (placeholder ?? '')}
            </span>
          </span>
          <ChevronDown
            size={16}
            aria-hidden
            style={{
              flexShrink: 0,
              color:      'var(--ff-text-muted)',
              transform:  open ? 'rotate(180deg)' : undefined,
              transition: 'transform 0.15s',
            }}
          />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        sideOffset={6}
        collisionPadding={12}
        className="w-[var(--radix-popover-trigger-width)] min-w-[160px] gap-0 p-1"
        style={{
          background:   'var(--ff-bg-card)',
          border:       '1px solid var(--ff-border)',
          borderRadius: '14px',
          boxShadow:    'var(--ff-shadow-pop)',
        }}
        onOpenAutoFocus={e => {
          e.preventDefault()
          listRef.current?.focus({ preventScroll: true })
        }}
      >
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={ariaLabelledBy}
          aria-label={ariaLabel}
          aria-activedescendant={activeIndex >= 0 ? `${uid}-opt-${activeIndex}` : undefined}
          onKeyDown={handleKeyDown}
          // Dentro de um Dialog modal o scroll fora do dialog é bloqueado; isto mantém a lista rolável.
          onWheel={e => e.stopPropagation()}
          onTouchMove={e => e.stopPropagation()}
          className="max-h-64 overflow-y-auto focus:outline-none"
          style={{ overscrollBehavior: 'contain' }}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value
            const isActive   = index === activeIndex
            const showGroup  = !!option.group && option.group !== options[index - 1]?.group
            return (
              <Fragment key={option.value}>
              {showGroup && (
                <div
                  role="presentation"
                  className="text-[11px] font-semibold uppercase tracking-wide"
                  style={{ padding: '10px 12px 4px', color: 'var(--ff-text-muted)' }}
                >
                  {option.group}
                </div>
              )}
              <div
                id={`${uid}-opt-${index}`}
                role="option"
                aria-selected={isSelected}
                aria-disabled={option.disabled || undefined}
                data-index={index}
                data-value={option.value}
                onClick={() => choose(index)}
                onMouseMove={() => { if (!option.disabled && activeIndex !== index) setActive(index) }}
                className="flex items-center justify-between gap-3 text-sm"
                style={{
                  minHeight:    '40px',
                  padding:      option.indent ? '8px 12px 8px 30px' : '8px 12px',
                  borderRadius: '10px',
                  cursor:       option.disabled ? 'not-allowed' : 'pointer',
                  opacity:      option.disabled ? 0.45 : 1,
                  fontWeight:   isSelected ? 600 : 400,
                  color:        option.color ?? (isSelected ? 'var(--ff-text-primary)' : 'var(--ff-text-secondary)'),
                  background:   isSelected
                    ? `color-mix(in srgb, ${option.accent ?? 'var(--ff-brand)'} ${option.accent ? 16 : 12}%, transparent)`
                    : isActive
                      ? 'var(--ff-bg-elevated)'
                      : 'transparent',
                  transition:   'background 0.1s',
                }}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  {option.indent && (
                    <span
                      aria-hidden
                      data-testid="select-option-indent"
                      style={{
                        flexShrink:   0,
                        width:        '10px',
                        height:       '10px',
                        marginTop:    '-6px',
                        marginLeft:   '-14px',
                        borderLeft:   '1.5px solid var(--ff-text-muted)',
                        borderBottom: '1.5px solid var(--ff-text-muted)',
                        borderRadius: '0 0 0 4px',
                        opacity:      0.6,
                      }}
                    />
                  )}
                  {isSelected && option.accent && (
                    <span
                      aria-hidden
                      data-testid="select-option-accent-dot"
                      className="flex-shrink-0 rounded-full"
                      style={{ width: 9, height: 9, background: option.accent }}
                    />
                  )}
                  {option.icon && <span className="flex flex-shrink-0 items-center">{option.icon}</span>}
                  <span className="truncate">{option.label}</span>
                </span>
                {isSelected && <Check size={16} aria-hidden style={{ flexShrink: 0, color: option.accent ? 'var(--ff-text-primary)' : 'var(--ff-brand-ink)' }} />}
              </div>
              </Fragment>
            )
          })}
        </div>
        {footer && (
          <div
            data-testid="select-footer"
            style={{
              margin:       '4px -4px -4px',
              padding:      '10px 12px',
              background:   'var(--ff-bg-elevated)',
              borderTop:    '1px solid var(--ff-border)',
              borderRadius: '0 0 13px 13px',
            }}
          >
            {footer}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
