import { ArrowRight, ArrowLeftRight } from 'lucide-react'
import { useNavigate }    from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'
import { TransactionType } from '@/features/categories/types/category.types'
import { TransactionStatus } from '@/features/transactions/types/transaction.types'
import CategoryIcon       from '@/features/categories/components/CategoryIcon'
import { resolveType, resolveStatus } from '@/lib/enumUtils'
import type { Transaction } from '@/features/transactions/types/transaction.types'

interface RecentTransactionsWidgetProps {
  transactions: Transaction[]
}

const statusStyles: Record<TransactionStatus, { bg: string; color: string; border: string; labelKey: string }> = {
  [TransactionStatus.Paid]: {
    bg:     'color-mix(in srgb, var(--ff-income) 10%, transparent)',
    color:  'var(--ff-income)',
    border: 'color-mix(in srgb, var(--ff-income) 20%, transparent)',
    labelKey: 'widgets.status.paid',
  },
  [TransactionStatus.Pending]: {
    bg:     'color-mix(in srgb, var(--ff-pending) 10%, transparent)',
    color:  'var(--ff-pending)',
    border: 'color-mix(in srgb, var(--ff-pending) 20%, transparent)',
    labelKey: 'widgets.status.pending',
  },
  [TransactionStatus.Scheduled]: {
    // Agendado é neutro (sem cor própria), igual ao campo Status do formulário.
    bg:     'var(--ff-bg-elevated)',
    color:  'var(--ff-text-secondary)',
    border: 'var(--ff-border)',
    labelKey: 'widgets.status.scheduled',
  },
}

// Cor e formatação para Transfer
function getAmountColor(type: TransactionType): string {
  if (type === TransactionType.Income)   return 'var(--ff-income)'
  if (type === TransactionType.Transfer) return 'var(--ff-transfer)'
  return 'var(--ff-expense)'
}

function formatAmount(amount: number, type: TransactionType, formatCurrency: (value: number) => string) {
  const formatted = formatCurrency(amount)
  if (type === TransactionType.Income)   return `+${formatted}`
  if (type === TransactionType.Transfer) return `↔ ${formatted}`
  return `-${formatted}`
}

export default function RecentTransactionsWidget({ transactions }: RecentTransactionsWidgetProps) {
  const { t } = useTranslation('dashboard')
  const { formatCurrency, formatDate } = useLocale()
  const navigate = useNavigate()

  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-sm" style={{ color: 'var(--ff-text-primary)' }}>
            {t('widgets.recentTransactions')}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
            {t('widgets.recentSubtitle')}
          </p>
        </div>
        <button
          onClick={() => navigate('/transactions')}
          className="flex items-center gap-1 text-xs transition-colors"
          style={{ color: 'var(--ff-brand-ink)' }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-brand-hover)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-brand-ink)')}
        >
          {t('widgets.viewAll')}
          <ArrowRight size={12} />
        </button>
      </div>

      {transactions.length === 0 ? (
        <div className="flex items-center justify-center py-8">
          <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>
            {t('widgets.noTransactionsPeriod')}
          </p>
        </div>
      ) : (
        <div className="-mx-2">
          {transactions.map((tx, idx) => {
            const type   = resolveType(tx.type)
            const status = resolveStatus(tx.status)
            const s      = statusStyles[status] ?? statusStyles[TransactionStatus.Paid]

            return (
              <div
                key={tx.id}
                className="flex items-center gap-3 px-2 py-3 rounded-lg transition-colors"
                style={{ borderTop: idx === 0 ? 'none' : '1px solid var(--ff-border)' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                {/* Ícone especial para Transfer */}
                {type === TransactionType.Transfer ? (
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: 'color-mix(in srgb, var(--ff-scheduled) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-scheduled) 20%, transparent)' }}
                  >
                    <ArrowLeftRight size={16} style={{ color: 'var(--ff-transfer)' }} />
                  </div>
                ) : (
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{
                      backgroundColor: tx.categoryColor ? `${tx.categoryColor}20` : 'var(--ff-bg-elevated)',
                      border:          tx.categoryColor ? `1px solid ${tx.categoryColor}30` : '1px solid var(--ff-border)',
                    }}
                  >
                    <CategoryIcon
                      icon={tx.categoryIcon  ?? 'ellipsis'}
                      color={tx.categoryColor ?? 'var(--ff-text-muted)'}
                      size={16}
                    />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: 'var(--ff-text-primary)' }}>
                    {tx.description || '—'}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
                      {formatDate(tx.date)}
                    </span>
                    {/* Badge Transfer */}
                    {type === TransactionType.Transfer && (
                      <span
                        className="text-xs px-1.5 py-0.5 rounded-full font-medium"
                        style={{ background: 'color-mix(in srgb, var(--ff-transfer) 10%, transparent)', color: 'var(--ff-transfer)', border: '1px solid color-mix(in srgb, var(--ff-transfer) 20%, transparent)' }}
                      >
                        {t('widgets.transfer')}
                      </span>
                    )}
                    {type !== TransactionType.Transfer && (
                      <span
                        className="text-xs px-1.5 py-0.5 rounded-full font-medium"
                        style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}
                      >
                        {t(s.labelKey)}
                      </span>
                    )}
                  </div>
                </div>

                <span
                  className="text-sm font-semibold flex-shrink-0"
                  style={{ color: getAmountColor(type) }}
                >
                  {formatAmount(tx.amount, type, formatCurrency)}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}