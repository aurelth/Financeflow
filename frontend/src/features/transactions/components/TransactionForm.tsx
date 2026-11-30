import { useEffect, useMemo, useRef, useState } from 'react'
import { isLikelyTransfer } from '@/lib/transferUtils'
import { X, Paperclip, FileText, Image, RefreshCw, ArrowLeftRight, Sparkles, CreditCard } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { QuickEntryDraft } from '@/features/quick-entry/types/quickEntry.types'
import AttachmentViewer from './AttachmentViewer'
import { useCategories, useGoalCategories } from '../../categories/api/useCategories'
import {
  useCreateTransaction,
  useUpdateTransaction,
  useUploadAttachment,
  useRemoveAttachment,
} from '../api/useTransactions'
import { TransactionType } from '../../categories/types/category.types'
import { resolveType } from '@/lib/enumUtils'
import {
  MAX_INSTALLMENTS, MIN_INSTALLMENTS, formatBRL, isTotalEnoughFor, isValidInstallmentCount, splitInstallments,
} from '../lib/installments'
import CategorySelect from './CategorySelect'
import AccountSelect from '@/features/accounts/components/AccountSelect'
import { useAccounts } from '@/features/accounts/api/useAccounts'
import {
  TransactionStatus,
  RecurrenceType,
  type Transaction,
  type CreateTransactionRequest,
  type UpdateTransactionRequest,
} from '../types/transaction.types'

interface TransactionFormProps {
  transaction?: Transaction
  onClose: () => void
  // Lançamento por IA: valores sugeridos (o usuário confere e salva), o comprovante que os originou
  // e a posição na fila quando a mesma foto/texto gerou mais de um lançamento
  draft?: QuickEntryDraft
  draftAttachment?: File | null
  draftProgress?: { current: number; total: number }
  onDiscardDrafts?: () => void
}

const defaultForm: CreateTransactionRequest = {
  amount: 0,
  type: TransactionType.Expense,
  date: new Date().toISOString().split('T')[0],
  description: '',
  status: TransactionStatus.Paid,
  isRecurring: false,
  recurrenceType: RecurrenceType.None,
  categoryId: '',
  subcategoryId: null,
  tags: [],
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
  transition: 'border-color 0.15s',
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

export default function TransactionForm({
  transaction, onClose, draft, draftAttachment, draftProgress, onDiscardDrafts,
}: TransactionFormProps) {
  const { t } = useTranslation('transactions')
  const isEditing = !!transaction

  const [form, setForm] = useState<CreateTransactionRequest>(
    transaction
      ? {
        amount:         transaction.amount,
        type:           transaction.type,
        date:           transaction.date.split('T')[0],
        description:    transaction.description,
        status:         transaction.status,
        isRecurring:    transaction.isRecurring,
        recurrenceType: transaction.recurrenceType,
        categoryId:     transaction.categoryId,
        subcategoryId:  transaction.subcategoryId,
        tags:           transaction.tags,
        accountId:      transaction.accountId,
        transferDirection: transaction.transferDirection ?? null,
      }
      : draft
        ? {
          ...defaultForm,
          amount:      draft.amount,
          type:        resolveType(draft.type),
          date:        draft.date.split('T')[0],
          description: draft.description,
          categoryId:  draft.categoryId ?? '',
        }
        : defaultForm
  )

  const [tagInput, setTagInput]                         = useState('')
  const [attachment, setAttachment]                     = useState<File | null>(draftAttachment ?? null)
  const [currentAttachmentPath, setCurrentAttachmentPath] = useState<string | null>(transaction?.attachmentPath ?? null)
  const [currentAttachmentName, setCurrentAttachmentName] = useState<string | null>(transaction?.attachmentName ?? null)
  const [showPropagateModal, setShowPropagateModal]     = useState(false)
  // Compra parcelada (só na criação): o valor digitado passa a ser o TOTAL, dividido em N parcelas mensais
  const [installmentsEnabled, setInstallmentsEnabled]   = useState(false)
  const [installmentCountInput, setInstallmentCountInput] = useState('12')

  const attachmentInputRef = useRef<HTMLInputElement>(null)

  const { data: categories = [] }     = useCategories()
  const { data: goalCategories = [] } = useGoalCategories()
  const { data: accounts = [] }       = useAccounts()

  // Sem escolha explícita o back-end usa a conta principal; o select reflete isso
  const defaultAccountId  = accounts.find(a => a.isDefault)?.id ?? ''
  const selectedAccountId = form.accountId ?? defaultAccountId

  // Transferência vinculada: tipo, valor, conta e sentido sustentam a outra ponta e ficam travados
  const isTransferForm = resolveType(form.type) === TransactionType.Transfer
  const isLinkedTransfer = !!transaction?.transferLinkId
  const isInstallment = !!transaction?.installmentGroupId

  const installmentCount = Number(installmentCountInput)
  const installmentsOn   = !isEditing && installmentsEnabled && !isTransferForm && !form.isRecurring
  const installmentCountValid = isValidInstallmentCount(installmentCount)
  const installmentTotalValid = installmentCountValid && isTotalEnoughFor(form.amount, installmentCount)
  const installmentParts = installmentsOn && installmentCountValid && form.amount > 0
    ? splitInstallments(form.amount, installmentCount)
    : []
  const installmentsBlocked = installmentsOn && (!installmentCountValid || !installmentTotalValid)

  const showAccountSelect = accounts.length > 1 || (!!transaction && !!transaction.accountId && accounts.every(a => a.id !== transaction.accountId))

  const createTransaction = useCreateTransaction()
  const updateTransaction = useUpdateTransaction(transaction?.id ?? '')
  const uploadAttachment  = useUploadAttachment(transaction?.id ?? '')
  const removeAttachment  = useRemoveAttachment(transaction?.id ?? '')
  
  const filteredCategories = useMemo(() => {
    let base: typeof categories = []

    if (form.type === TransactionType.Transfer) {
      base = categories
    } else if (form.type === TransactionType.Expense) {
      base = [...categories.filter(c => c.type === form.type), ...goalCategories]
    } else {
      base = categories.filter(c => c.type === form.type)
    }

    // Se estiver editando e a categoria atual não estiver na lista, adiciona
    if (form.categoryId && !base.find(c => c.id === form.categoryId)) {
      const current = [...categories, ...goalCategories].find(c => c.id === form.categoryId)
      if (current) base = [current, ...base]
    }

    return base
  }, [form.type, form.categoryId, categories, goalCategories])

  const selectedCategory = [...categories, ...goalCategories].find(c => c.id === form.categoryId)
  const subcategories    = selectedCategory?.subcategories ?? []
  const initialType      = useRef(form.type)

  useEffect(() => {
    if (form.type === initialType.current) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(f => ({ ...f, categoryId: '', subcategoryId: null }))
  }, [form.type])

  const amountAlterado       = transaction && form.amount       !== transaction.amount
  const descricaoAlterada    = transaction && form.description  !== transaction.description
  const categoriaAlterada    = transaction && form.categoryId   !== transaction.categoryId
  const subcategoriaAlterada = transaction && form.subcategoryId !== transaction.subcategoryId

  const devePerguntar = isEditing
    && (transaction?.recurrenceGroupId || transaction?.installmentGroupId)
    && (amountAlterado || descricaoAlterada || categoriaAlterada || subcategoriaAlterada)

  function handleSubmit() {
    if (!form.categoryId || form.amount <= 0) return
    if (isTransferForm && !form.transferDirection) return
    if (isEditing && devePerguntar) { setShowPropagateModal(true); return }
    executarUpdate(false)
  }

  function executarUpdate(propagateToFuture: boolean) {
    setShowPropagateModal(false)
    const updateData: UpdateTransactionRequest = { ...form, propagateToFuture }
    updateTransaction.mutate(updateData, {
      onSuccess: () => {
        if (attachment) {
          uploadAttachment.mutate(attachment, {
            onSuccess: updated => {
              setCurrentAttachmentPath(updated.attachmentPath)
              setCurrentAttachmentName(updated.attachmentName ?? null)
              setAttachment(null)
              onClose()
            }
          })
        } else {
          onClose()
        }
      },
    })
  }

  function handleCreate() {
    if (isTransferForm && !form.transferDirection) return
    if (installmentsBlocked) return
    createTransaction.mutate(
      {
        data: installmentsOn ? { ...form, installmentCount } : form,
        attachment: attachment ?? undefined,
      },
      { onSuccess: onClose }
    )
  }

  function addTag() {
    const tag = tagInput.trim()
    if (tag && !form.tags.includes(tag)) setForm(f => ({ ...f, tags: [...f.tags, tag] }))
    setTagInput('')
  }

  function removeTag(tag: string) {
    setForm(f => ({ ...f, tags: f.tags.filter(t => t !== tag) }))
  }

  const isPending =
    createTransaction.isPending || updateTransaction.isPending ||
    uploadAttachment.isPending  || removeAttachment.isPending

  return (
    <>
      <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
        <div
          className="w-full max-w-lg rounded-2xl shadow-[var(--ff-shadow-pop)] max-h-[calc(100dvh-2rem)] overflow-y-auto"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-6 py-4"
            style={{ borderBottom: '1px solid var(--ff-border)' }}
          >
            <h2 className="font-semibold text-lg" style={{ color: 'var(--ff-text-primary)' }}>
              {isEditing ? 'Editar transação' : 'Nova transação'}
            </h2>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg transition-all"
              style={{ color: 'var(--ff-text-muted)' }}
              onMouseEnter={e => {
                e.currentTarget.style.color      = 'var(--ff-text-primary)'
                e.currentTarget.style.background = 'var(--ff-bg-elevated)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.color      = 'var(--ff-text-muted)'
                e.currentTarget.style.background = 'transparent'
              }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="px-6 py-5 space-y-4">

            {/* Parcela de uma compra parcelada */}
            {isInstallment && transaction && (
              <div
                data-testid="installment-edit-banner"
                className="flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs"
                style={{ background: 'color-mix(in srgb, var(--ff-transfer) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-transfer) 20%, transparent)', color: 'var(--ff-transfer)' }}
              >
                <CreditCard size={14} className="flex-shrink-0 mt-0.5" />
                <span>
                  {t('installments.editBanner', { number: transaction.installmentNumber, count: transaction.installmentCount })}
                </span>
              </div>
            )}

            {/* Rascunho da IA: nada é salvo sem o usuário conferir */}
            {draft && (
              <div
                data-testid="ai-draft-banner"
                className="flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs"
                style={{ background: 'color-mix(in srgb, var(--ff-brand) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-brand) 25%, transparent)', color: 'var(--ff-brand)' }}
              >
                <Sparkles size={14} className="flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p>{t('quickEntry.draftBanner')}</p>
                  {draftProgress && draftProgress.total > 1 && (
                    <p className="mt-1 font-medium" data-testid="ai-draft-progress">
                      {t('quickEntry.draftProgress', { current: draftProgress.current, total: draftProgress.total })}
                    </p>
                  )}
                </div>
                {onDiscardDrafts && draftProgress && draftProgress.total > 1 && (
                  <button type="button" onClick={onDiscardDrafts} className="underline whitespace-nowrap">
                    {t('quickEntry.discardRest')}
                  </button>
                )}
              </div>
            )}

            {/* Tipo */}
            <div className="grid grid-cols-3 gap-2">
              {[TransactionType.Expense, TransactionType.Income, TransactionType.Transfer].map(t => (
                <button
                  key={t}
                  onClick={() => setForm(f => ({
                    ...f,
                    type: t,
                    // Transferência precisa de sentido; os outros tipos não têm
                    transferDirection: t === TransactionType.Transfer ? (f.transferDirection ?? 'Out') : null,
                  }))}
                  disabled={isLinkedTransfer || isInstallment}
                  className="py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  style={form.type === t
                    ? t === TransactionType.Income
                      ? { background: 'color-mix(in srgb, var(--ff-income) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-income) 40%, transparent)', color: 'var(--ff-income)' }
                      : t === TransactionType.Expense
                        ? { background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-expense) 40%, transparent)', color: 'var(--ff-expense)' }
                        : { background: 'color-mix(in srgb, var(--ff-transfer) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-transfer) 40%, transparent)', color: 'var(--ff-transfer)' }
                    : { background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)', color: 'var(--ff-text-muted)' }
                  }
                >
                  {t === TransactionType.Income
                    ? '↑ Receita'
                    : t === TransactionType.Expense
                      ? '↓ Despesa'
                      : '↔ Transfer.'
                  }
                </button>
              ))}
            </div>

            {/* Aviso informativo para Transfer */}
            {form.type === TransactionType.Transfer && (
              <div
                className="flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs"
                style={{ background: 'color-mix(in srgb, var(--ff-transfer) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-transfer) 20%, transparent)', color: 'var(--ff-transfer)' }}
              >
                <ArrowLeftRight size={14} className="flex-shrink-0 mt-0.5" />
                <span>
                  Transferências entre contas não contam como receita nem despesa — são movimentações internas.
                </span>
              </div>
            )}

            {/* Sentido da transferência nesta conta */}
            {isTransferForm && (
              <div>
                <label style={labelStyle}>Nesta conta, o dinheiro…</label>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Sentido da transferência">
                  {([['Out', '↗ Saiu'], ['In', '↙ Entrou']] as const).map(([dir, label]) => (
                    <button
                      key={dir}
                      type="button"
                      aria-pressed={form.transferDirection === dir}
                      disabled={isLinkedTransfer}
                      onClick={() => setForm(f => ({ ...f, transferDirection: dir }))}
                      className="py-2 rounded-xl text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                      style={form.transferDirection === dir
                        ? { background: 'color-mix(in srgb, var(--ff-transfer) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ff-transfer) 40%, transparent)', color: 'var(--ff-transfer)' }
                        : { background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)', color: 'var(--ff-text-muted)' }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {isLinkedTransfer ? (
                  <p className="text-xs mt-1.5" style={{ color: 'var(--ff-text-muted)' }}>
                    Vinculada a {transaction?.counterpartAccountName ?? 'outra conta'}. Para mudar tipo, valor, conta ou
                    sentido, desfaça o vínculo na lista de transações.
                  </p>
                ) : (
                  <p className="text-xs mt-1.5" style={{ color: 'var(--ff-text-muted)' }}>
                    Para criar as duas pontas de uma vez, use “Transferir entre contas”.
                  </p>
                )}
              </div>
            )}

            {/* Valor */}
            <div>
              <label style={labelStyle}>{installmentsOn ? t('installments.totalAmount') : 'Valor'}</label>
              <input
                type="number" min="0" step="0.01"
                disabled={isLinkedTransfer}
                value={form.amount || ''}
                onChange={e => setForm(f => ({ ...f, amount: Number(e.target.value) }))}
                placeholder="0,00"
                style={inputStyle}
                onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
                onBlur={e => (e.target.style.borderColor  = 'var(--ff-border)')}
              />
            </div>

            {/* Descrição */}
            <div>
              <label style={labelStyle}>Descrição</label>
              <input
                type="text"
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Ex: Almoço, Salário, Transferência..."
                style={inputStyle}
                onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
                onBlur={e => (e.target.style.borderColor  = 'var(--ff-border)')}
              />
              {isLikelyTransfer(form.description) && form.type !== TransactionType.Transfer && (
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, type: TransactionType.Transfer, transferDirection: f.transferDirection ?? 'Out' }))}
                  className="flex items-center gap-1.5 mt-1.5 text-xs transition-colors"
                  style={{ color: 'var(--ff-transfer)' }}
                  onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-transfer)')}
                  onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-transfer)')}
                >
                  <ArrowLeftRight size={12} />
                  Esta parece uma transferência — clique para marcar
                </button>
              )}
            </div>

            {/* Data e Status */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
              <div>
                <label style={labelStyle}>Data</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                  style={{ ...inputStyle, height: '44px' }}
                  onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
                  onBlur={e => (e.target.style.borderColor  = 'var(--ff-border)')}
                />
              </div>
              <div>
                <label style={labelStyle}>Status</label>
                <select
                  value={form.status}
                  onChange={e => setForm(f => ({ ...f, status: Number(e.target.value) as TransactionStatus }))}
                  style={{ ...inputStyle, height: '44px' }}
                  onFocus={e => (e.currentTarget.style.borderColor = 'var(--ff-brand)')}
                  onBlur={e => (e.currentTarget.style.borderColor  = 'var(--ff-border)')}
                >
                  <option value={TransactionStatus.Paid}>Pago</option>
                  <option value={TransactionStatus.Pending}>Pendente</option>
                  <option value={TransactionStatus.Scheduled}>Agendado</option>
                </select>
              </div>
            </div>

            {/* Conta — só aparece quando o utilizador tem mais de uma conta */}
            {showAccountSelect && (
              <div>
                <label htmlFor="transaction-account" style={labelStyle}>Conta</label>
                <AccountSelect
                  id="transaction-account"
                  value={selectedAccountId}
                  currentAccountId={transaction?.accountId}
                  onChange={accountId => setForm(f => ({ ...f, accountId }))}
                  disabled={isLinkedTransfer}
                  style={{ ...inputStyle, fontSize: '14px' }}
                />
              </div>
            )}

            {/* Categoria */}
            <div>
              <label style={labelStyle}>Categoria</label>
              <CategorySelect
                categories={filteredCategories}
                value={form.categoryId}
                onChange={categoryId => setForm(f => ({ ...f, categoryId, subcategoryId: null }))}
              />
              {selectedCategory?.isGoalCategory && (
                <p className="text-xs mt-1.5 flex items-center gap-1" style={{ color: 'var(--ff-brand)' }}>
                  🎯 Esta despesa será contabilizada no progresso da meta
                </p>
              )}
            </div>

            {/* Subcategoria — oculta para Transfer e categorias de meta */}
            {subcategories.length > 0
              && form.type !== TransactionType.Transfer
              && !selectedCategory?.isGoalCategory && (
              <div>
                <label style={labelStyle}>Subcategoria</label>
                <select
                  value={form.subcategoryId ?? ''}
                  onChange={e => setForm(f => ({ ...f, subcategoryId: e.target.value || null }))}
                  style={inputStyle}
                  onFocus={e => (e.currentTarget.style.borderColor = 'var(--ff-brand)')}
                  onBlur={e => (e.currentTarget.style.borderColor  = 'var(--ff-border)')}
                >
                  <option value="">Nenhuma</option>
                  {subcategories.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}

            {/* Recorrência — oculta para Transfer e para parcelas (parcelar e repetir são conceitos diferentes) */}
            {form.type !== TransactionType.Transfer && !isInstallment && (
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isRecurring}
                    disabled={installmentsOn}
                    onChange={e => setForm(f => ({
                      ...f,
                      isRecurring:    e.target.checked,
                      recurrenceType: e.target.checked ? RecurrenceType.Monthly : RecurrenceType.None,
                    }))}
                    style={{ accentColor: 'var(--ff-brand)', width: 16, height: 16 }}
                  />
                  <span className="text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
                    Transação recorrente
                  </span>
                </label>
                {form.isRecurring && (
                  <select
                    value={form.recurrenceType}
                    onChange={e => setForm(f => ({ ...f, recurrenceType: Number(e.target.value) as RecurrenceType }))}
                    style={inputStyle}
                    onFocus={e => (e.currentTarget.style.borderColor = 'var(--ff-brand)')}
                    onBlur={e => (e.currentTarget.style.borderColor  = 'var(--ff-border)')}
                  >
                    <option value={RecurrenceType.Daily}>Diária</option>
                    <option value={RecurrenceType.Weekly}>Semanal</option>
                    <option value={RecurrenceType.Monthly}>Mensal</option>
                    <option value={RecurrenceType.Yearly}>Anual</option>
                  </select>
                )}
              </div>
            )}

            {/* Parcelamento — só na criação, e não junto com recorrência */}
            {!isEditing && form.type !== TransactionType.Transfer && !form.isRecurring && (
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={installmentsEnabled}
                    onChange={e => setInstallmentsEnabled(e.target.checked)}
                    style={{ accentColor: 'var(--ff-brand)', width: 16, height: 16 }}
                  />
                  <span className="text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
                    {t('installments.toggle')}
                  </span>
                </label>

                {installmentsEnabled && (
                  <div className="space-y-2">
                    <div>
                      <label htmlFor="installment-count" style={labelStyle}>{t('installments.count')}</label>
                      <input
                        id="installment-count"
                        type="number"
                        min={MIN_INSTALLMENTS}
                        max={MAX_INSTALLMENTS}
                        step={1}
                        value={installmentCountInput}
                        onChange={e => setInstallmentCountInput(e.target.value)}
                        style={inputStyle}
                        onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
                        onBlur={e => (e.target.style.borderColor  = 'var(--ff-border)')}
                      />
                    </div>

                    {!installmentCountValid && (
                      <p role="alert" className="text-xs" style={{ color: 'var(--ff-expense)' }}>
                        {t('installments.invalidCount')}
                      </p>
                    )}
                    {installmentCountValid && !installmentTotalValid && form.amount > 0 && (
                      <p role="alert" className="text-xs" style={{ color: 'var(--ff-expense)' }}>
                        {t('installments.tooSmall')}
                      </p>
                    )}

                    {installmentParts.length > 0 && (
                      <div
                        data-testid="installment-preview"
                        className="rounded-xl px-3 py-2.5 text-xs"
                        style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
                      >
                        {installmentParts[0] === installmentParts[installmentParts.length - 1]
                          ? t('installments.previewEqual', { count: installmentCount, amount: formatBRL(installmentParts[0]) })
                          : t('installments.previewUneven', {
                              count: installmentCount,
                              first: formatBRL(installmentParts[0]),
                              rest:  formatBRL(installmentParts[installmentParts.length - 1]),
                            })}
                        <p className="mt-1" style={{ color: 'var(--ff-text-muted)' }}>{t('installments.hint')}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Comprovante */}
            <div>
              <label style={labelStyle}>Comprovante</label>
              {attachment ? (
                <div
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5"
                  style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)' }}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: 'var(--ff-bg-card)' }}
                  >
                    {attachment.type.startsWith('image/')
                      ? <Image size={16} style={{ color: 'var(--ff-brand)' }} />
                      : <FileText size={16} style={{ color: 'var(--ff-brand)' }} />
                    }
                  </div>
                  <span className="text-sm truncate flex-1" style={{ color: 'var(--ff-text-secondary)' }}>
                    {attachment.name}
                  </span>
                  <button
                    onClick={() => setAttachment(null)}
                    className="flex-shrink-0 transition-colors"
                    style={{ color: 'var(--ff-text-muted)' }}
                    onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-expense)')}
                    onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : currentAttachmentPath ? (
                <div
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5"
                  style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)' }}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: 'var(--ff-bg-card)' }}
                  >
                    <AttachmentViewer
                      transactionId={transaction!.id}
                      fileName={currentAttachmentName ?? currentAttachmentPath.split('/').pop() ?? 'comprovante'}
                      triggerIcon="file"
                    />
                  </div>
                  <span className="text-sm truncate flex-1" style={{ color: 'var(--ff-text-secondary)' }}>
                    {currentAttachmentName ?? currentAttachmentPath.split('/').pop()}
                  </span>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => attachmentInputRef.current?.click()}
                      className="text-xs transition-colors"
                      style={{ color: 'var(--ff-brand)' }}
                      onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-brand-hover)')}
                      onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-brand)')}
                    >
                      Substituir
                    </button>
                    <span style={{ color: 'var(--ff-border)' }}>|</span>
                    <button
                      onClick={() => removeAttachment.mutate(undefined, {
                        onSuccess: () => { setCurrentAttachmentPath(null); setCurrentAttachmentName(null) }
                      })}
                      disabled={removeAttachment.isPending}
                      className="text-xs disabled:opacity-50 transition-colors"
                      style={{ color: 'var(--ff-expense)' }}
                    >
                      {removeAttachment.isPending ? 'Removendo...' : 'Remover'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => attachmentInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm transition-colors"
                  style={{ border: '1px dashed var(--ff-border)', color: 'var(--ff-text-muted)' }}
                  onMouseEnter={e => {
                    e.currentTarget.style.color       = 'var(--ff-text-secondary)'
                    e.currentTarget.style.borderColor = 'var(--ff-brand)'
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.color       = 'var(--ff-text-muted)'
                    e.currentTarget.style.borderColor = 'var(--ff-border)'
                  }}
                >
                  <Paperclip size={14} />
                  Adicionar comprovante
                </button>
              )}
              <input
                ref={attachmentInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={e => setAttachment(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </div>

            {/* Tags */}
            <div>
              <label style={labelStyle}>Tags</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
                  placeholder="Adicionar tag..."
                  style={inputStyle}
                  onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
                  onBlur={e => (e.target.style.borderColor  = 'var(--ff-border)')}
                />
                <button
                  onClick={addTag}
                  className="px-4 py-2.5 rounded-xl text-sm transition-colors"
                  style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--ff-brand)')}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--ff-border)')}
                >
                  +
                </button>
              </div>
              {form.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {form.tags.map(tag => (
                    <span
                      key={tag}
                      className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg"
                      style={{
                        background: 'var(--ff-bg-elevated)',
                        color:      'var(--ff-text-secondary)',
                        border:     '1px solid var(--ff-border)',
                      }}
                    >
                      {tag}
                      <button
                        onClick={() => removeTag(tag)}
                        className="transition-colors"
                        style={{ color: 'var(--ff-text-muted)' }}
                        onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-expense)')}
                        onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                      >
                        <X size={10} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div
            className="flex gap-3 px-6 py-4"
            style={{ borderTop: '1px solid var(--ff-border)' }}
          >
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
              style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              Cancelar
            </button>
            <button
              onClick={isEditing ? handleSubmit : handleCreate}
              disabled={isPending || !form.categoryId || form.amount <= 0 || installmentsBlocked}
              className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
              style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
              onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand-hover)' }}
              onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand)' }}
            >
              {isPending ? 'Salvando...' : isEditing ? 'Atualizar' : 'Criar'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal de propagação */}
      {showPropagateModal && (
        <div className="fixed inset-0 z-[60] flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
          <div
            className="rounded-2xl p-6 w-full max-w-md shadow-[var(--ff-shadow-pop)]"
            style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
          >
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
              style={{ background: 'var(--ff-brand-soft)', border: '1px solid color-mix(in srgb, var(--ff-income) 20%, transparent)' }}
            >
              <RefreshCw size={22} style={{ color: 'var(--ff-brand)' }} />
            </div>

            <h2 className="font-semibold text-lg mb-1" style={{ color: 'var(--ff-text-primary)' }}>
              {isInstallment ? t('installments.propagateTitle') : 'Editar transação recorrente'}
            </h2>
            <p className="text-sm mb-6" style={{ color: 'var(--ff-text-muted)' }}>
              {isInstallment
                ? t('installments.propagateBody')
                : 'Esta transação faz parte de um grupo recorrente. Como deseja aplicar as alterações?'}
            </p>

            <div className="flex flex-col gap-2">
              <button
                onClick={() => executarUpdate(false)}
                disabled={isPending}
                className="w-full px-4 py-3 rounded-xl text-sm font-medium transition-colors text-left disabled:opacity-50"
                style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-primary)' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <p className="font-semibold">{isInstallment ? t('installments.propagateOnly') : 'Apenas esta'}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
                  {isInstallment
                    ? t('installments.propagateOnlyDesc')
                    : 'Altera somente esta ocorrência. As futuras permanecem inalteradas.'}
                </p>
              </button>
              <button
                onClick={() => executarUpdate(true)}
                disabled={isPending}
                className="w-full px-4 py-3 rounded-xl text-sm font-medium transition-colors text-left disabled:opacity-50"
                style={{
                  border:     '1px solid color-mix(in srgb, var(--ff-income) 30%, transparent)',
                  background: 'color-mix(in srgb, var(--ff-income) 5%, transparent)',
                  color:      'var(--ff-text-primary)',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-income) 10%, transparent)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-income) 5%, transparent)')}
              >
                <p className="font-semibold" style={{ color: 'var(--ff-income)' }}>
                  {isInstallment ? t('installments.propagateFuture') : 'Esta e todas as futuras'}
                </p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
                  {isInstallment
                    ? t('installments.propagateFutureDesc')
                    : 'Aplica as alterações a todas as ocorrências futuras do grupo.'}
                </p>
              </button>
              <button
                onClick={() => setShowPropagateModal(false)}
                className="w-full px-4 py-2.5 rounded-xl text-sm transition-colors mt-1"
                style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-muted)' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}