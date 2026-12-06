import { ArrowLeftRight, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'
import { usePendingTransfers, useLinkTransfers } from '../api/useTransfers'

// Pontas de transferência que ainda não têm a outra metade. Cada uma mostra a melhor sugestão
// de par (de outra conta) e permite vincular com um clique.
export default function PendingTransfersPanel() {
  const { t } = useTranslation('transfers')
  const { formatCurrency, formatDate } = useLocale()
  const { data: pending = [], isLoading } = usePendingTransfers()
  const link = useLinkTransfers()

  if (isLoading || pending.length === 0) return null

  return (
    <section
      aria-label={t('pending.aria')}
      className="rounded-xl overflow-hidden"
      style={{ border: '1px solid color-mix(in srgb, var(--ff-scheduled) 25%, transparent)' }}
    >
      <div
        className="flex items-center gap-2 px-4 py-3 text-sm"
        style={{ background: 'color-mix(in srgb, var(--ff-transfer) 8%, transparent)', color: 'var(--ff-transfer)' }}
      >
        <ArrowLeftRight size={15} />
        <span className="font-medium">
          {t('pending.title', { count: pending.length })}
        </span>
        <span className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
          {t('pending.missing')}
        </span>
      </div>

      <ul className="divide-y" style={{ borderColor: 'var(--ff-border)' }}>
        {pending.map(({ transaction, suggestion }) => (
          <li
            key={transaction.transactionId}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            style={{ background: 'var(--ff-bg-card)' }}
          >
            <div className="min-w-0">
              <p className="text-sm truncate" style={{ color: 'var(--ff-text-primary)' }}>
                {transaction.description || t('pending.fallbackDescription')}
              </p>
              <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
                {t(transaction.direction === 'In' ? 'pending.in' : 'pending.out')} · {transaction.accountName ?? t('pending.accountFallback')} ·{' '}
                {formatDate(transaction.date)} · {formatCurrency(transaction.amount)}
              </p>
            </div>

            {suggestion ? (
              <div className="flex items-center gap-3">
                <p className="text-xs text-right" style={{ color: 'var(--ff-text-muted)' }}>
                  {t('pending.probablePair', { account: suggestion.candidate.accountName ?? t('pending.otherAccount'), date: formatDate(suggestion.candidate.date) })}
                  {suggestion.willConvert && ` ${t('pending.willConvert')}`}
                </p>
                <button
                  onClick={() =>
                    link.mutate({
                      firstTransactionId:  transaction.transactionId,
                      secondTransactionId: suggestion.candidate.transactionId,
                    })
                  }
                  disabled={link.isPending}
                  aria-label={t('pending.linkAria', { name: transaction.description || t('pending.linkFallback') })}
                  className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium disabled:opacity-50"
                  style={{ background: 'color-mix(in srgb, var(--ff-transfer) 12%, transparent)', color: 'var(--ff-transfer)', border: '1px solid color-mix(in srgb, var(--ff-transfer) 30%, transparent)' }}
                >
                  {link.isPending && <Loader2 size={12} className="animate-spin" />}
                  {t('pending.link')}
                </button>
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
                {t('pending.noSuggestion')}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
