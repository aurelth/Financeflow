import { useState } from 'react'
import { X, ArrowLeftRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAccounts } from '@/features/accounts/api/useAccounts'
import Select from '@/components/ui/Select'
import DatePicker from '@/components/ui/DatePicker'
import { useCreateTransfer } from '../api/useTransfers'

interface TransferFormDialogProps {
  onClose: () => void
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: 'var(--ff-bg-elevated)',
  border: '1px solid var(--ff-border)',
  borderRadius: '12px',
  padding: '10px 16px',
  color: 'var(--ff-text-primary)',
  fontSize: '14px',
  outline: 'none',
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

// Cria as duas pontas (saída na origem, entrada no destino) e o vínculo numa só chamada
export default function TransferFormDialog({ onClose }: TransferFormDialogProps) {
  const { t } = useTranslation('transfers')
  const { data: accounts = [] } = useAccounts()
  const createTransfer = useCreateTransfer()

  const [fromAccountId, setFromAccountId] = useState('')
  const [toAccountId, setToAccountId]     = useState('')
  const [amount, setAmount]               = useState('')
  const [date, setDate]                   = useState(new Date().toISOString().split('T')[0])
  const [description, setDescription]     = useState('')

  const value = Number(amount)
  const sameAccount = !!fromAccountId && fromAccountId === toAccountId
  const canSubmit =
    !!fromAccountId && !!toAccountId && !sameAccount && value > 0 && !!date && !createTransfer.isPending

  function handleSubmit() {
    if (!canSubmit) return

    createTransfer.mutate(
      {
        fromAccountId,
        toAccountId,
        amount: value,
        date,
        description: description.trim() || undefined,
      },
      { onSuccess: onClose },
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
      <div
        role="dialog"
        aria-label={t('form.title')}
        className="w-full max-w-md rounded-2xl shadow-[var(--ff-shadow-pop)]"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div
          className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom: '1px solid var(--ff-border)' }}
        >
          <h2 className="font-semibold flex items-center gap-2" style={{ color: 'var(--ff-text-primary)' }}>
            <ArrowLeftRight size={16} style={{ color: 'var(--ff-transfer)' }} />
            {t('form.title')}
          </h2>
          <button onClick={onClose} aria-label={t('common:actions.close')} style={{ color: 'var(--ff-text-muted)' }}>
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
            <div>
              <label htmlFor="transfer-from" style={labelStyle}>{t('form.from')}</label>
              <Select
                id="transfer-from"
                value={fromAccountId}
                onChange={setFromAccountId}
                placeholder={t('form.select')}
                options={accounts.map(a => ({ value: a.id, label: a.name }))}
              />
            </div>
            <div>
              <label htmlFor="transfer-to" style={labelStyle}>{t('form.to')}</label>
              <Select
                id="transfer-to"
                value={toAccountId}
                onChange={setToAccountId}
                placeholder={t('form.select')}
                options={accounts.map(a => ({ value: a.id, label: a.name }))}
              />
            </div>
          </div>

          {sameAccount && (
            <p role="alert" className="text-xs" style={{ color: 'var(--ff-expense)' }}>
              {t('form.sameAccount')}
            </p>
          )}

          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
            <div>
              <label htmlFor="transfer-amount" style={labelStyle}>{t('form.amount')}</label>
              <input
                id="transfer-amount"
                type="number" min="0" step="0.01"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0,00"
                style={{ ...inputStyle, height: '44px' }}
              />
            </div>
            <div>
              <label htmlFor="transfer-date" style={labelStyle}>{t('form.date')}</label>
              <DatePicker
                id="transfer-date"
                value={date}
                onChange={setDate}
              />
            </div>
          </div>

          <div>
            <label htmlFor="transfer-description" style={labelStyle}>{t('form.description')}</label>
            <input
              id="transfer-description"
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder={t('form.descriptionPlaceholder')}
              style={inputStyle}
            />
          </div>

          <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
            {t('form.hint')}
          </p>
        </div>

        <div
          className="flex items-center justify-end gap-2 px-6 py-4"
          style={{ borderTop: '1px solid var(--ff-border)' }}
        >
          <button
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-sm"
            style={{ color: 'var(--ff-text-muted)' }}
          >
            {t('common:actions.cancel')}
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="h-9 px-4 rounded-xl text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
          >
            {createTransfer.isPending ? t('common:actions.saving') : t('form.submit')}
          </button>
        </div>
      </div>
    </div>
  )
}
