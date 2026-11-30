import { useMemo, useState } from 'react'
import { ArrowLeftRight, Plus, Receipt, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useTransactions }           from '../api/useTransactions'
import { useCategories }             from '../../categories/api/useCategories'
import { useAccounts }               from '@/features/accounts/api/useAccounts'
import TransactionTable              from '../components/TransactionTable'
import TransactionFilters            from '../components/TransactionFilters'
import TransactionForm               from '../components/TransactionForm'
import DeleteTransactionDialog       from '../components/DeleteTransactionDialog'
import InstallmentPlanDialog         from '../components/InstallmentPlanDialog'
import TransactionBatchBar           from '../components/TransactionBatchBar'
import BatchEditDialog               from '../components/BatchEditDialog'
import BatchDeleteDialog             from '../components/BatchDeleteDialog'
import TransferFormDialog             from '@/features/transfers/components/TransferFormDialog'
import UnlinkTransferDialog          from '@/features/transfers/components/UnlinkTransferDialog'
import PendingTransfersPanel         from '@/features/transfers/components/PendingTransfersPanel'
import QuickEntryDialog              from '@/features/quick-entry/components/QuickEntryDialog'
import RecurringSuggestionsPanel     from '@/features/recurring/components/RecurringSuggestionsPanel'
import ExportButton                  from '@/features/reports/components/ExportButton'
import EmptyState                    from '@/components/ui/EmptyState'
import SkeletonTable                 from '@/components/ui/SkeletonTable'
import type { Transaction, GetTransactionsQuery } from '../types/transaction.types'
import type { QuickEntryBatch } from '@/features/quick-entry/types/quickEntry.types'

function getDefaultFilters(): GetTransactionsQuery {
  const now      = new Date()
  const year     = now.getFullYear()
  const month    = now.getMonth()
  const firstDay = new Date(year, month, 1)
  const lastDay  = new Date(year, month + 1, 0)
  const toDateString = (d: Date) => d.toISOString().split('T')[0]
  return { page: 1, pageSize: 20, dateFrom: toDateString(firstDay), dateTo: toDateString(lastDay) }
}

const DEFAULT_FILTERS: GetTransactionsQuery = getDefaultFilters()

export default function TransactionsPage() {
  const { t } = useTranslation('transactions')
  const [filters, setFilters]       = useState<GetTransactionsQuery>(DEFAULT_FILTERS)
  const [showForm, setShowForm]     = useState(false)
  const [editingTx, setEditingTx]   = useState<Transaction | null>(null)
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null)
  const [showTransferForm, setShowTransferForm] = useState(false)
  const [unlinkingTx, setUnlinkingTx] = useState<Transaction | null>(null)
  const [showQuickEntry, setShowQuickEntry] = useState(false)
  const [planGroupId, setPlanGroupId] = useState<string | null>(null)
  // Fila de rascunhos da IA: o formulário abre um por vez, em ordem
  const [aiBatch, setAiBatch]       = useState<QuickEntryBatch | null>(null)
  const [aiIndex, setAiIndex]       = useState(0)
  // Seleção para ações em lote: vale só para a página e os filtros atuais
  const [selectedIds, setSelectedIds]       = useState<ReadonlySet<string>>(new Set())
  const [showBatchEdit, setShowBatchEdit]   = useState(false)
  const [showBatchDelete, setShowBatchDelete] = useState(false)

  const { data, isLoading }       = useTransactions(filters)
  const { data: categories = [] } = useCategories()
  const { data: accounts = [] }   = useAccounts()

  const transactions = useMemo(() => data?.items ?? [], [data])
  const totalPages   = data?.totalPages ?? 1
  const currentPage  = filters.page     ?? 1

  const filterMonth = filters.dateFrom ? new Date(filters.dateFrom).getMonth() + 1 : undefined
  const filterYear  = filters.dateFrom ? new Date(filters.dateFrom).getFullYear()  : undefined

  const isEmpty = !isLoading && transactions.length === 0

  // Só conta o que ainda está na página: uma linha que sumiu do refetch não fica selecionada "fantasma"
  const selectedTransactions = useMemo(
    () => transactions.filter(tx => selectedIds.has(tx.id)),
    [transactions, selectedIds],
  )

  function clearSelection() {
    setSelectedIds(new Set())
  }

  function handleToggleSelected(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleToggleAll() {
    const allSelected = transactions.length > 0 && transactions.every(tx => selectedIds.has(tx.id))
    setSelectedIds(allSelected ? new Set() : new Set(transactions.map(tx => tx.id)))
  }

  function handleEdit(tx: Transaction) {
    setEditingTx(tx)
    setShowForm(true)
  }

  function handleCloseForm() {
    setShowForm(false)
    setEditingTx(null)
  }

  function handleQuickEntryResult(batch: QuickEntryBatch) {
    setShowQuickEntry(false)
    setAiBatch(batch)
    setAiIndex(0)
  }

  // Salvar ou fechar o formulário passa para o próximo rascunho; no último, encerra a fila
  function handleCloseDraft() {
    if (aiBatch && aiIndex + 1 < aiBatch.drafts.length) setAiIndex(i => i + 1)
    else setAiBatch(null)
  }

  function handleFilterChange(newFilters: GetTransactionsQuery) {
    clearSelection()
    setFilters({ ...newFilters, page: 1 })
  }

  function handlePageChange(page: number) {
    clearSelection()
    setFilters(f => ({ ...f, page }))
  }

  return (
    <div className="space-y-6">

      {/* Cabeçalho */}
      {/* Quebra o cabeçalho inteiro (título em cima, botões embaixo) em vez de espremer os botões:
          com espaço, os quatro ficam numa linha só, ao lado do título */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 grow basis-[14rem]">
          <h1 className="text-xl font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
            Transações
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
            Registre e acompanhe as suas receitas e despesas
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportButton
            defaultMonth={filterMonth}
            defaultYear={filterYear}
            className="h-10 sm:h-9 py-0 justify-center max-sm:flex-auto max-sm:px-3"
          />
          {accounts.length > 1 && (
            <button
              onClick={() => setShowTransferForm(true)}
              className="flex items-center justify-center gap-2 h-10 sm:h-9 px-4 rounded-xl text-sm font-medium transition-colors max-sm:flex-auto max-sm:px-3 whitespace-nowrap"
              style={{ background: 'color-mix(in srgb, var(--ff-transfer) 10%, transparent)', color: 'var(--ff-transfer)', border: '1px solid color-mix(in srgb, var(--ff-transfer) 30%, transparent)' }}
            >
              <ArrowLeftRight size={15} />
              Transferir entre contas
            </button>
          )}
          <button
            onClick={() => setShowQuickEntry(true)}
            className="flex items-center justify-center gap-2 h-10 sm:h-9 px-4 rounded-xl text-sm font-medium transition-colors max-sm:flex-auto max-sm:px-3 whitespace-nowrap"
            style={{ background: 'color-mix(in srgb, var(--ff-brand) 10%, transparent)', color: 'var(--ff-brand-ink)', border: '1px solid color-mix(in srgb, var(--ff-brand) 30%, transparent)' }}
          >
            <Sparkles size={15} />
            {t('quickEntry.button')}
          </button>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center justify-center gap-2 h-10 sm:h-9 px-4 rounded-xl text-sm font-medium transition-colors max-sm:flex-auto max-sm:px-3 whitespace-nowrap"
            style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-brand-hover)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'var(--ff-brand)')}
          >
            <Plus size={16} />
            Nova transação
          </button>
        </div>
      </div>

      {/* Pontas de transferência sem par (some quando não há nenhuma) */}
      <PendingTransfersPanel />

      {/* Assinaturas e contas recorrentes detectadas no histórico (some quando não há nenhuma) */}
      <RecurringSuggestionsPanel />

      {/* Filtros */}
      <TransactionFilters
        filters={filters}
        categories={categories}
        onChange={handleFilterChange}
        onClear={() => { clearSelection(); setFilters(DEFAULT_FILTERS) }}
      />

      {/* Skeleton loading em vez de spinner */}
      {isLoading && <SkeletonTable rows={6} columns={5} />}

      {/* Tabela */}
      {!isLoading && !isEmpty && (
        <TransactionTable
          transactions={transactions}
          onEdit={handleEdit}
          onDelete={tx => setDeletingTx(tx)}
          onUnlink={tx => setUnlinkingTx(tx)}
          onShowInstallments={tx => setPlanGroupId(tx.installmentGroupId ?? null)}
          showAccount={accounts.length > 1}
          selection={{
            selectedIds,
            onToggle:    handleToggleSelected,
            onToggleAll: handleToggleAll,
          }}
        />
      )}

      {selectedTransactions.length > 0 && (
        <TransactionBatchBar
          count={selectedTransactions.length}
          onEdit={() => setShowBatchEdit(true)}
          onDelete={() => setShowBatchDelete(true)}
          onClear={clearSelection}
        />
      )}

      {/* EmptyState reutilizável */}
      {isEmpty && (
        <EmptyState
          icon={Receipt}
          title="Nenhuma transação encontrada"
          description="Ainda não tens transações no período seleccionado. Cria a tua primeira receita ou despesa."
          action={{
            label:   'Criar primeira transação',
            onClick: () => setShowForm(true),
          }}
        />
      )}

      {/* Paginação */}
      {!isLoading && totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="px-3 py-1.5 rounded-lg text-sm transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ color: 'var(--ff-text-muted)' }}
            onMouseEnter={e => {
              e.currentTarget.style.color       = 'var(--ff-text-primary)'
              e.currentTarget.style.background  = 'var(--ff-bg-elevated)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.color       = 'var(--ff-text-muted)'
              e.currentTarget.style.background  = 'transparent'
            }}
          >
            Anterior
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
            <button
              key={page}
              onClick={() => handlePageChange(page)}
              className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
              style={page === currentPage
                ? { background: 'color-mix(in srgb, var(--ff-brand) 10%, transparent)', color: 'var(--ff-brand-ink)', outline: '1px solid color-mix(in srgb, var(--ff-brand) 30%, transparent)' }
                : { color: 'var(--ff-text-muted)' }
              }
              onMouseEnter={e => {
                if (page !== currentPage) {
                  e.currentTarget.style.color       = 'var(--ff-text-primary)'
                  e.currentTarget.style.background  = 'var(--ff-bg-elevated)'
                }
              }}
              onMouseLeave={e => {
                if (page !== currentPage) {
                  e.currentTarget.style.color       = 'var(--ff-text-muted)'
                  e.currentTarget.style.background  = 'transparent'
                }
              }}
            >
              {page}
            </button>
          ))}

          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="px-3 py-1.5 rounded-lg text-sm transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ color: 'var(--ff-text-muted)' }}
            onMouseEnter={e => {
              e.currentTarget.style.color       = 'var(--ff-text-primary)'
              e.currentTarget.style.background  = 'var(--ff-bg-elevated)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.color       = 'var(--ff-text-muted)'
              e.currentTarget.style.background  = 'transparent'
            }}
          >
            Próximo
          </button>
        </div>
      )}

      {showForm && (
        <TransactionForm transaction={editingTx ?? undefined} onClose={handleCloseForm} />
      )}

      {showQuickEntry && (
        <QuickEntryDialog onClose={() => setShowQuickEntry(false)} onResult={handleQuickEntryResult} />
      )}

      {aiBatch && (
        <TransactionForm
          key={aiIndex}
          draft={aiBatch.drafts[aiIndex]}
          draftAttachment={aiBatch.image}
          draftProgress={{ current: aiIndex + 1, total: aiBatch.drafts.length }}
          onDiscardDrafts={() => setAiBatch(null)}
          onClose={handleCloseDraft}
        />
      )}

      {showTransferForm && (
        <TransferFormDialog onClose={() => setShowTransferForm(false)} />
      )}

      {unlinkingTx?.transferLinkId && (
        <UnlinkTransferDialog
          linkId={unlinkingTx.transferLinkId}
          summary={`${unlinkingTx.description || 'Transferência'} · ${unlinkingTx.accountName ?? ''} ↔ ${unlinkingTx.counterpartAccountName ?? ''}`}
          onClose={() => setUnlinkingTx(null)}
        />
      )}

      {planGroupId && (
        <InstallmentPlanDialog groupId={planGroupId} onClose={() => setPlanGroupId(null)} />
      )}

      {deletingTx && (
        <DeleteTransactionDialog transaction={deletingTx} onClose={() => setDeletingTx(null)} />
      )}

      {showBatchEdit && selectedTransactions.length > 0 && (
        <BatchEditDialog
          transactions={selectedTransactions}
          onClose={() => setShowBatchEdit(false)}
          onDone={clearSelection}
        />
      )}

      {showBatchDelete && selectedTransactions.length > 0 && (
        <BatchDeleteDialog
          transactions={selectedTransactions}
          onClose={() => setShowBatchDelete(false)}
          onDone={clearSelection}
        />
      )}
    </div>
  )
}