import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Select, { type SelectOption } from '@/components/ui/Select'
import { useAccounts } from '../api/useAccounts'

interface AccountSelectProps {
  value:      string
  onChange:   (accountId: string) => void
  // Quando informado, adiciona uma primeira opção vazia traduzida:
  // 'all' → "Todas as contas" (filtros) · 'auto' → "Reconhecer automaticamente" (upload de OFX)
  // 'default' → "Conta principal" (upload de CSV, que não identifica a conta)
  emptyOption?: 'all' | 'auto' | 'default'
  // Garante que uma conta arquivada já usada continue visível ao editar
  currentAccountId?: string
  // Esconde o seletor quando o utilizador só tem uma conta (evita ruído para quem não precisa)
  hideWhenSingle?: boolean
  // Texto do campo enquanto nenhuma conta está escolhida (sem emptyOption: a escolha é obrigatória)
  placeholder?: string
  style?:     React.CSSProperties
  id?:        string
  disabled?:  boolean
  size?:      'md' | 'sm'
}

export default function AccountSelect({
  value, onChange, emptyOption, currentAccountId, hideWhenSingle = false, placeholder, style, id, disabled, size = 'md',
}: AccountSelectProps) {
  const { t } = useTranslation('accounts')
  const { data: accounts = [] } = useAccounts(!!currentAccountId)

  const visible = accounts.filter(a => !a.isArchived || a.id === currentAccountId)

  if (hideWhenSingle && visible.length <= 1) return null

  // "Reconhecer automaticamente" ganha a cor da marca: é a escolha que deixa o app decidir e precisa ser vista
  const highlightAuto = emptyOption === 'auto'

  const options: SelectOption[] = [
    ...(emptyOption
      ? [{
          value: '',
          label: emptyOption === 'all'
            ? t('select.allAccounts')
            : emptyOption === 'default' ? t('import.default') : t('import.auto'),
          ...(highlightAuto ? { icon: <Sparkles size={15} aria-hidden />, color: 'var(--ff-brand-ink)' } : null),
        }]
      : []),
    ...visible.map(a => ({
      value: a.id,
      label: `${a.name}${a.isArchived ? ` (${t('card.archived')})` : ''}`,
      accent: a.color,
    })),
  ]

  // Gatilho tingido enquanto a escolha é "Reconhecer automaticamente"; com uma conta escolhida volta ao normal
  const autoStyle: React.CSSProperties | undefined = highlightAuto && value === ''
    ? {
        background:  'color-mix(in srgb, var(--ff-brand) 14%, var(--ff-bg-card))',
        borderColor: 'color-mix(in srgb, var(--ff-brand) 55%, var(--ff-border))',
        fontWeight:  600,
      }
    : undefined

  return (
    <Select
      id={id}
      disabled={disabled}
      aria-label={t('select.label')}
      value={value}
      onChange={onChange}
      options={options}
      placeholder={placeholder}
      size={size}
      style={{ ...autoStyle, ...style }}
    />
  )
}
