import { useTranslation } from 'react-i18next'
import Select from '@/components/ui/Select'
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
  style?:     React.CSSProperties
  id?:        string
  disabled?:  boolean
  size?:      'md' | 'sm'
}

export default function AccountSelect({
  value, onChange, emptyOption, currentAccountId, hideWhenSingle = false, style, id, disabled, size = 'md',
}: AccountSelectProps) {
  const { t } = useTranslation('accounts')
  const { data: accounts = [] } = useAccounts(!!currentAccountId)

  const visible = accounts.filter(a => !a.isArchived || a.id === currentAccountId)

  if (hideWhenSingle && visible.length <= 1) return null

  const options = [
    ...(emptyOption
      ? [{
          value: '',
          label: emptyOption === 'all'
            ? t('select.allAccounts')
            : emptyOption === 'default' ? t('import.default') : t('import.auto'),
        }]
      : []),
    ...visible.map(a => ({
      value: a.id,
      label: `${a.name}${a.isArchived ? ` (${t('card.archived')})` : ''}`,
    })),
  ]

  return (
    <Select
      id={id}
      disabled={disabled}
      aria-label={t('select.label')}
      value={value}
      onChange={onChange}
      options={options}
      size={size}
      style={style}
    />
  )
}
