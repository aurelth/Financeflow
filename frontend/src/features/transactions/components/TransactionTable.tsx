import type { CSSProperties } from 'react'
import { Pencil, Trash2, RefreshCw, ArrowLeftRight, Unlink, CreditCard } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { TransactionStatus, RecurrenceType, type Transaction } from '../types/transaction.types'
import { TransactionType } from '../../categories/types/category.types'
import CategoryIcon  from '../../categories/components/CategoryIcon'
import AttachmentViewer from './AttachmentViewer'
import AccountChip from '@/features/accounts/components/AccountChip'
import { resolveType, resolveStatus } from '@/lib/enumUtils'
import { useLocale } from '@/hooks/useLocale'

interface TransactionTableProps {
  transactions: Transaction[]
  onEdit:       (transaction: Transaction) => void
  onDelete:     (transaction: Transaction) => void
  // Desfaz o vínculo de uma transferência pareada (aparece só nas transferências com par)
  onUnlink?:    (transaction: Transaction) => void
  // Abre o plano de parcelas de uma compra parcelada (o selo "3/12" vira botão quando informado)
  onShowInstallments?: (transaction: Transaction) => void
  // Mostra o nome da conta sob a descrição (útil quando o utilizador tem mais de uma conta)
  showAccount?: boolean
  // Cor cadastrada de cada conta (id → cor), para pintar a etiqueta do nome; sem cor, vale a da marca
  accountColors?: ReadonlyMap<string, string | null>
  // Seleção múltipla para as ações em lote (sem isso a tabela não mostra caixas de seleção)
  selection?:   TransactionSelection
}

export interface TransactionSelection {
  selectedIds: ReadonlySet<string>
  onToggle:    (id: string) => void
  // Marca todas as linhas da página; se todas já estão marcadas, desmarca
  onToggleAll: () => void
}

const statusConfig: Record<TransactionStatus, { labelKey: string; bg: string; color: string; border: string }> = {
  [TransactionStatus.Paid]: {
    labelKey: 'status.paid',
    bg:     'color-mix(in srgb, var(--ff-income) 10%, transparent)',
    color:  'var(--ff-income)',
    border: 'color-mix(in srgb, var(--ff-income) 20%, transparent)',
  },
  [TransactionStatus.Pending]: {
    labelKey: 'status.pending',
    bg:     'color-mix(in srgb, var(--ff-pending) 10%, transparent)',
    color:  'var(--ff-pending)',
    border: 'color-mix(in srgb, var(--ff-pending) 20%, transparent)',
  },
  [TransactionStatus.Scheduled]: {
    labelKey: 'status.scheduled',
    // Agendado é neutro (sem cor própria), igual ao campo Status do formulário.
    bg:     'var(--ff-bg-elevated)',
    color:  'var(--ff-text-secondary)',
    border: 'var(--ff-border)',
  },
}

// Etiqueta arredondada na cor de destaque (fundo 10%, borda 20%): Pago, Transferência e "sem par"
function pillStyle(color: string): CSSProperties {
  return {
    background: `color-mix(in srgb, ${color} 10%, transparent)`,
    color,
    border:     `1px solid color-mix(in srgb, ${color} 20%, transparent)`,
  }
}

const recurrenceKey: Record<RecurrenceType, string> = {
  [RecurrenceType.None]:    '',
  [RecurrenceType.Daily]:   'recurrence.daily',
  [RecurrenceType.Weekly]:  'recurrence.weekly',
  [RecurrenceType.Monthly]: 'recurrence.monthly',
  [RecurrenceType.Yearly]:  'recurrence.yearly',
}

function formatAmount(amount: number, type: TransactionType, formatCurrency: (value: number) => string) {
  const formatted = formatCurrency(amount)
  if (type === TransactionType.Income)   return `+${formatted}`
  if (type === TransactionType.Transfer) return `↔ ${formatted}`
  return `-${formatted}`
}

// Cor do valor por tipo
function getAmountColor(type: TransactionType): string {
  if (type === TransactionType.Income)   return 'var(--ff-income)'
  if (type === TransactionType.Transfer) return 'var(--ff-transfer)'
  return 'var(--ff-expense)'
}

export default function TransactionTable({ transactions, onEdit, onDelete, onUnlink, onShowInstallments, showAccount = false, accountColors, selection }: TransactionTableProps) {
  const { t } = useTranslation('transactions')
  const { formatCurrency, formatDate } = useLocale()

  const selectedCount = selection ? transactions.filter(tx => selection.selectedIds.has(tx.id)).length : 0
  const allSelected   = selection !== undefined && selectedCount === transactions.length && transactions.length > 0
  const someSelected  = selectedCount > 0 && !allSelected

  // Com seleção, o card mobile ganha uma coluna à esquerda para a caixa e as demais células andam uma coluna
  const col1 = selection ? 'max-md:col-start-2' : 'max-md:col-start-1'
  const col2 = selection ? 'max-md:col-start-3' : 'max-md:col-start-2'

  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>
          {t('table.empty')}
        </p>
      </div>
    )
  }

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{ border: '1px solid var(--ff-border)' }}
    >
      {/* No mobile o cabeçalho some, então "selecionar todos" ganha uma barra própria */}
      {selection && (
        <label
          className="flex items-center gap-3 px-4 py-3 text-sm md:hidden"
          style={{ background: 'var(--ff-bg-card)', borderBottom: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
        >
          <input
            type="checkbox"
            className="size-5 cursor-pointer accent-[var(--ff-brand)]"
            checked={allSelected}
            ref={el => { if (el) el.indeterminate = someSelected }}
            onChange={selection.onToggleAll}
          />
          {t('table.selectAll')}
        </label>
      )}
      <table className="w-full text-sm max-md:block">
        <thead className="max-md:hidden">
          <tr style={{ background: 'var(--ff-bg-card)', borderBottom: '1px solid var(--ff-border)' }}>
            {selection && (
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  className="size-4 cursor-pointer accent-[var(--ff-brand)]"
                  aria-label={t('table.selectAllAria')}
                  checked={allSelected}
                  ref={el => { if (el) el.indeterminate = someSelected }}
                  onChange={selection.onToggleAll}
                />
              </th>
            )}
            {[t('fields.description'), t('fields.category'), t('fields.date'), t('fields.status'), t('fields.amount'), t('table.actions')].map((h, i) => (
              <th
                key={h}
                className={`px-4 py-3 font-medium text-xs uppercase tracking-wide ${i >= 4 ? 'text-right' : 'text-left'}`}
                style={{ color: 'var(--ff-text-muted)' }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-md:block">
          {transactions.map(tx => {
            const type   = resolveType(tx.type)
            const status = resolveStatus(tx.status)
            const s      = statusConfig[status] ?? statusConfig[TransactionStatus.Paid]
            const isSelected = selection?.selectedIds.has(tx.id) ?? false
            const rowBackground = isSelected ? 'color-mix(in srgb, var(--ff-income) 7%, transparent)' : 'var(--ff-bg-card)'

            return (
              <tr
                key={tx.id}
                aria-selected={selection ? isSelected : undefined}
                className={`transition-colors duration-150 max-md:grid max-md:gap-x-3 max-md:gap-y-2 max-md:p-3 ${
                  selection ? 'max-md:grid-cols-[auto_minmax(0,1fr)_auto]' : 'max-md:grid-cols-[minmax(0,1fr)_auto]'
                }`}
                style={{ background: rowBackground, borderBottom: '1px solid var(--ff-border-subtle)' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
                onMouseLeave={e => (e.currentTarget.style.background = rowBackground)}
              >
                {selection && (
                  <td className="w-10 px-3 py-3 max-md:col-start-1 max-md:row-span-3 max-md:row-start-1 max-md:self-start max-md:p-0 max-md:pt-0.5">
                    <input
                      type="checkbox"
                      className="size-4 cursor-pointer accent-[var(--ff-brand)] max-md:size-5"
                      aria-label={t('table.selectRow', { name: tx.description || t('table.rowFallback') })}
                      checked={isSelected}
                      onChange={() => selection.onToggle(tx.id)}
                    />
                  </td>
                )}

                {/* Descrição */}
                <td className={`px-4 py-3 max-md:p-0 ${col1} max-md:row-start-1 max-md:min-w-0`}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="font-medium md:truncate md:max-w-[200px] max-md:break-words max-md:min-w-0"
                      style={{ color: 'var(--ff-text-primary)' }}
                    >
                      {tx.description || '—'}
                    </span>
                    {tx.attachmentPath && (
                      <AttachmentViewer
                        transactionId={tx.id}
                        fileName={tx.attachmentName ?? tx.attachmentPath.split('/').pop() ?? t('form.receiptDefaultName')}
                        triggerIcon="paperclip"
                      />
                    )}
                    {tx.installmentGroupId && tx.installmentNumber && tx.installmentCount && (
                      <button
                        type="button"
                        data-testid="installment-badge"
                        onClick={() => onShowInstallments?.(tx)}
                        disabled={!onShowInstallments}
                        title={t('installments.badgeTitle', { number: tx.installmentNumber, count: tx.installmentCount })}
                        className="flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-md flex-shrink-0 disabled:cursor-default"
                        style={{
                          background: 'color-mix(in srgb, var(--ff-scheduled) 10%, transparent)',
                          color:      'var(--ff-transfer)',
                          border:     '1px solid color-mix(in srgb, var(--ff-scheduled) 25%, transparent)',
                        }}
                      >
                        <CreditCard size={10} />
                        {tx.installmentNumber}/{tx.installmentCount}
                      </button>
                    )}
                    {tx.isRecurring && recurrenceKey[tx.recurrenceType] && (
                      <span
                        className="flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-md flex-shrink-0"
                        style={{
                          background: 'var(--ff-brand-soft)',
                          color:      'var(--ff-brand-ink)',
                          border:     '1px solid color-mix(in srgb, var(--ff-brand) 20%, transparent)',
                        }}
                      >
                        <RefreshCw size={10} />
                        {t(recurrenceKey[tx.recurrenceType])}
                      </span>
                    )}
                    {/* Badge Transfer */}
                    {type === TransactionType.Transfer && (
                      <span
                        className="flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-md flex-shrink-0"
                        style={{
                          background: 'color-mix(in srgb, var(--ff-scheduled) 10%, transparent)',
                          color:      'var(--ff-transfer)',
                          border:     '1px solid color-mix(in srgb, var(--ff-scheduled) 20%, transparent)',
                        }}
                      >
                        <ArrowLeftRight size={10} />
                        {t('table.transfer')}
                      </span>
                    )}
                    {/* Outra ponta da transferência: para onde foi / de onde veio, ou a etiqueta "sem par" */}
                    {type === TransactionType.Transfer && tx.transferDirection && (
                      tx.transferLinkId ? (
                        <span className="text-xs flex-shrink-0" style={{ color: 'var(--ff-text-muted)' }}>
                          {t(tx.transferDirection === 'Out' ? 'table.directionTo' : 'table.directionFrom', { account: tx.counterpartAccountName ?? t('form.otherAccount') })}
                        </span>
                      ) : (
                        <span
                          data-testid="unpaired-pill"
                          className="text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 whitespace-nowrap"
                          style={pillStyle('var(--ff-pending)')}
                        >
                          {t('table.unpaired')}
                        </span>
                      )
                    )}
                  </div>
                  {showAccount && tx.accountName && (
                    <div className="mt-1">
                      <AccountChip name={tx.accountName} color={accountColors?.get(tx.accountId)} />
                    </div>
                  )}
                  {tx.tags.length > 0 && (
                    <div className="flex gap-1 mt-1 flex-wrap">
                      {tx.tags.map(tag => (
                        <span
                          key={tag}
                          className="text-xs px-1.5 py-0.5 rounded-md"
                          style={{
                            background: 'var(--ff-bg-elevated)',
                            color:      'var(--ff-text-muted)',
                          }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </td>

                {/* Categoria */}
                <td className={`px-4 py-3 max-md:p-0 ${col1} max-md:row-start-2 max-md:min-w-0`}>
                  <div className="flex items-center gap-2">
                    {/* Ícone especial para Transfer */}
                    {type === TransactionType.Transfer ? (
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0"
                        style={{ background: 'color-mix(in srgb, var(--ff-scheduled) 10%, transparent)' }}
                      >
                        <ArrowLeftRight size={12} style={{ color: 'var(--ff-transfer)' }} />
                      </span>
                    ) : (
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0"
                        style={{
                          backgroundColor: tx.categoryColor ? `${tx.categoryColor}20` : 'var(--ff-bg-elevated)',
                        }}
                      >
                        <CategoryIcon
                          icon={tx.categoryIcon  ?? 'ellipsis'}
                          color={tx.categoryColor ?? 'var(--ff-text-muted)'}
                          size={14}
                        />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate" style={{ color: 'var(--ff-text-secondary)' }}>
                        {tx.categoryName ?? '—'}
                      </p>
                      {tx.subcategoryName && (
                        <p className="text-xs truncate" style={{ color: 'var(--ff-text-muted)' }}>
                          {tx.subcategoryName}
                        </p>
                      )}
                    </div>
                  </div>
                </td>

                {/* Data */}
                <td className={`px-4 py-3 whitespace-nowrap max-md:p-0 ${col2} max-md:row-start-2 max-md:text-right max-md:text-xs max-md:self-center`} style={{ color: 'var(--ff-text-muted)' }}>
                  {formatDate(tx.date)}
                </td>

                {/* Status */}
                <td className={`px-4 py-3 max-md:p-0 ${col1} max-md:row-start-3 max-md:self-center`}>
                  {type === TransactionType.Transfer ? (
                    <span
                      className="text-xs px-2 py-0.5 rounded-full font-medium"
                      style={pillStyle('var(--ff-transfer)')}
                    >
                      {t('table.transfer')}
                    </span>
                  ) : (
                    <span
                      className="text-xs px-2 py-0.5 rounded-full font-medium"
                      style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}
                    >
                      {t(s.labelKey)}
                    </span>
                  )}
                </td>

                {/* Valor */}
                <td className={`px-4 py-3 text-right whitespace-nowrap font-semibold max-md:p-0 ${col2} max-md:row-start-1`}>
                  <span style={{ color: getAmountColor(type) }}>
                    {formatAmount(tx.amount, type, formatCurrency)}
                  </span>
                </td>

                {/* Ações */}
                <td className={`px-4 py-3 max-md:p-0 ${col2} max-md:row-start-3`}>
                  <div className="flex items-center justify-end gap-1">
                    {onUnlink && tx.transferLinkId && (
                      <button
                        onClick={() => onUnlink(tx)}
                        className="p-1.5 max-md:p-2.5 rounded-lg transition-all duration-200"
                        style={{ color: 'var(--ff-text-muted)' }}
                        onMouseEnter={e => {
                          e.currentTarget.style.color      = 'var(--ff-transfer)'
                          e.currentTarget.style.background = 'var(--ff-bg-elevated)'
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.color      = 'var(--ff-text-muted)'
                          e.currentTarget.style.background = 'transparent'
                        }}
                        title={t('table.unlink')}
                        aria-label={t('table.unlinkAria', { name: tx.description || t('table.transferFallback') })}
                      >
                        <Unlink size={14} />
                      </button>
                    )}
                    <button
                      onClick={() => onEdit(tx)}
                      className="p-1.5 max-md:p-2.5 rounded-lg transition-all duration-200"
                      style={{ color: 'var(--ff-text-muted)' }}
                      onMouseEnter={e => {
                        e.currentTarget.style.color      = 'var(--ff-text-primary)'
                        e.currentTarget.style.background = 'var(--ff-bg-elevated)'
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.color      = 'var(--ff-text-muted)'
                        e.currentTarget.style.background = 'transparent'
                      }}
                      title={t('common:actions.edit')}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => onDelete(tx)}
                      className="p-1.5 max-md:p-2.5 rounded-lg transition-all duration-200"
                      style={{ color: 'var(--ff-text-muted)' }}
                      onMouseEnter={e => {
                        e.currentTarget.style.color      = 'var(--ff-expense)'
                        e.currentTarget.style.background = 'var(--ff-bg-elevated)'
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.color      = 'var(--ff-text-muted)'
                        e.currentTarget.style.background = 'transparent'
                      }}
                      title={t('common:actions.remove')}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}