import { useState } from 'react'
import { Unlink, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useCategories } from '@/features/categories/api/useCategories'
import { TransactionType } from '@/features/categories/types/category.types'
import Select from '@/components/ui/Select'
import { useUnlinkTransfer } from '../api/useTransfers'

interface UnlinkTransferDialogProps {
  linkId:         string
  /** Descrição curta do par, ex.: "Conta A → Conta B" */
  summary?:       string
  onClose:        () => void
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 500,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color: 'var(--ff-text-muted)',
  marginBottom: '6px',
}

// Ao desfazer, a categoria original (perdida ao virar transferência) é escolhida de novo
export default function UnlinkTransferDialog({ linkId, summary, onClose }: UnlinkTransferDialogProps) {
  const { t } = useTranslation('transfers')
  const { data: categories = [] } = useCategories()
  const unlink = useUnlinkTransfer(linkId)

  const expenseCategories = categories.filter(c => c.type === TransactionType.Expense)
  const incomeCategories  = categories.filter(c => c.type === TransactionType.Income)

  const [outCategoryId, setOutCategoryId] = useState('')
  const [inCategoryId, setInCategoryId]   = useState('')

  const canRevert = !!outCategoryId && !!inCategoryId && !unlink.isPending

  function handleRevert() {
    if (!canRevert) return
    unlink.mutate({ outCategoryId, inCategoryId, deleteTransactions: false }, { onSuccess: onClose })
  }

  function handleDelete() {
    unlink.mutate({ deleteTransactions: true }, { onSuccess: onClose })
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
      <div
        role="dialog"
        aria-label={t('unlink.title')}
        className="w-full max-w-md rounded-2xl shadow-[var(--ff-shadow-pop)]"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div
          className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom: '1px solid var(--ff-border)' }}
        >
          <h2 className="font-semibold flex items-center gap-2" style={{ color: 'var(--ff-text-primary)' }}>
            <Unlink size={16} style={{ color: 'var(--ff-transfer)' }} />
            {t('unlink.title')}
          </h2>
          <button onClick={onClose} aria-label={t('common:actions.close')} style={{ color: 'var(--ff-text-muted)' }}>
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {summary && (
            <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>{summary}</p>
          )}
          <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>
            {t('unlink.intro')}
          </p>

          <div>
            <label htmlFor="unlink-out-category" style={labelStyle}>{t('unlink.outCategory')}</label>
            <Select
              id="unlink-out-category"
              value={outCategoryId}
              onChange={setOutCategoryId}
              placeholder={t('form.select')}
              options={expenseCategories.map(c => ({ value: c.id, label: c.name }))}
            />
          </div>

          <div>
            <label htmlFor="unlink-in-category" style={labelStyle}>{t('unlink.inCategory')}</label>
            <Select
              id="unlink-in-category"
              value={inCategoryId}
              onChange={setInCategoryId}
              placeholder={t('form.select')}
              options={incomeCategories.map(c => ({ value: c.id, label: c.name }))}
            />
          </div>
        </div>

        <div
          className="flex items-center justify-between gap-2 px-6 py-4"
          style={{ borderTop: '1px solid var(--ff-border)' }}
        >
          <button
            onClick={handleDelete}
            disabled={unlink.isPending}
            className="h-9 px-3 rounded-xl text-xs font-medium disabled:opacity-50"
            style={{ color: 'var(--ff-expense)', border: '1px solid color-mix(in srgb, var(--ff-expense) 30%, transparent)' }}
          >
            {t('unlink.deleteBoth')}
          </button>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="h-9 px-4 rounded-xl text-sm" style={{ color: 'var(--ff-text-muted)' }}>
              {t('common:actions.cancel')}
            </button>
            <button
              onClick={handleRevert}
              disabled={!canRevert}
              className="h-9 px-4 rounded-xl text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
            >
              {unlink.isPending ? t('common:actions.saving') : t('unlink.confirm')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
