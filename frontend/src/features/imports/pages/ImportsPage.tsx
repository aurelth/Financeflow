import { useState } from 'react'
import { Upload, FileText, CheckCircle, XCircle, Clock, Loader2, RefreshCw, Trash2 } from 'lucide-react'
import { useImports, useUploadOFX, useDeleteImport } from '../api/useImports'
import OFXUploadZone from '../components/OFXUploadZone'
import CsvImport from '../components/CsvImport'
import PasteImport from '../components/PasteImport'
import DeleteImportDialog from '../components/DeleteImportDialog'
import ImportNameEditor from '../components/ImportNameEditor'
import AccountChip from '@/features/accounts/components/AccountChip'
import AccountSelect from '@/features/accounts/components/AccountSelect'
import { useAccounts } from '@/features/accounts/api/useAccounts'
import { defaultImportName, importDisplayName } from '../lib/importName'
import { CSV_IMPORT_ENABLED } from '../lib/importFormats'
import type { BankImportDto, BankImportStatus } from '../types/imports.types'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'
import { getApiErrorMessage } from '@/lib/apiError'

type ImportMode = 'ofx' | 'csv' | 'paste'

// A aba CSV só existe com o CSV ligado (ver lib/importFormats.ts)
const importModes = (): readonly ImportMode[] => (CSV_IMPORT_ENABLED ? ['ofx', 'csv', 'paste'] : ['ofx', 'paste'])

const REFRESH_MIN_MS = 600

function StatusBadge({ status }: { status: BankImportStatus }) {
  const { t } = useTranslation('imports')
  const map: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
    'Pending':    { label: 'status.pending',    color: 'var(--ff-pending)', bg: 'color-mix(in srgb, var(--ff-pending) 10%, transparent)',  icon: <Clock size={12} /> },
    'Processing': { label: 'status.processing', color: 'var(--ff-scheduled)', bg: 'color-mix(in srgb, var(--ff-scheduled) 10%, transparent)',  icon: <Loader2 size={12} className="animate-spin" /> },
    'Completed':  { label: 'status.completed',  color: 'var(--ff-income)', bg: 'color-mix(in srgb, var(--ff-income) 10%, transparent)',  icon: <CheckCircle size={12} /> },
    'Failed':     { label: 'status.failed',     color: 'var(--ff-expense)', bg: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', icon: <XCircle size={12} /> },
    '1':          { label: 'status.pending',    color: 'var(--ff-pending)', bg: 'color-mix(in srgb, var(--ff-pending) 10%, transparent)',  icon: <Clock size={12} /> },
    '2':          { label: 'status.processing', color: 'var(--ff-scheduled)', bg: 'color-mix(in srgb, var(--ff-scheduled) 10%, transparent)',  icon: <Loader2 size={12} className="animate-spin" /> },
    '3':          { label: 'status.completed',  color: 'var(--ff-income)', bg: 'color-mix(in srgb, var(--ff-income) 10%, transparent)',  icon: <CheckCircle size={12} /> },
    '4':          { label: 'status.failed',     color: 'var(--ff-expense)', bg: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', icon: <XCircle size={12} /> },
  }

  const entry = map[String(status)]
  if (!entry) return null

  const { label, color, bg, icon } = entry
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium"
      style={{ color, background: bg }}
    >
      {icon}{t(label)}
    </span>
  )
}

interface ImportHistoryRowProps {
  item: BankImportDto
  // Cor cadastrada na conta da importação (vazia quando a conta não está na lista, ex.: arquivada)
  accountColor?: string
  onPreview: (id: string) => void
  onDelete: (id: string) => void
  isDeleting: boolean
}

function ImportHistoryRow({ item, accountColor, onPreview, onDelete, isDeleting }: ImportHistoryRowProps) {
  const { t } = useTranslation('imports')
  const { formatDateTime, language } = useLocale()
  const date = formatDateTime(new Date(`${item.createdAt}Z`))
  const statementLabel = t('history.defaultName')
  const displayName = importDisplayName(item, statementLabel, language)
  const defaultName = defaultImportName(item, statementLabel, language)

  const statusStr  = String(item.status)
  const isCompleted = statusStr === 'Completed' || statusStr === '3'
  const isPending   = statusStr === 'Pending'   || statusStr === '1'

  return (
    <div
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-5 py-4 rounded-xl transition-colors"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <div className="flex items-center gap-4 min-w-0 flex-1">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: 'var(--ff-bg-elevated)' }}
        >
          <FileText size={16} style={{ color: 'var(--ff-brand-ink)' }} />
        </div>
        <div className="min-w-0 flex-1">
          <ImportNameEditor item={item} displayName={displayName} defaultName={defaultName} />
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs" style={{ color: 'var(--ff-text-muted)' }}>
            <span>{date} · {item.totalRecords} {t('history.transactions')}{item.accountName ? ' ·' : ''}</span>
            {item.accountName && <AccountChip name={item.accountName} color={accountColor} />}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:flex-shrink-0">
        {isCompleted && (
          <div className="w-full sm:w-auto sm:text-right">
            <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
              <span style={{ color: 'var(--ff-income)' }}>{item.imported} {t('history.imported')}</span>
              {item.duplicates > 0 && <> · {item.duplicates} {t('history.duplicates')}</>}
              {item.errors > 0 && <> · {item.errors} {t('history.errors')}</>}
            </p>
          </div>
        )}

        <StatusBadge status={item.status} />

        {(isCompleted || isPending) && (
          <button
            onClick={() => onPreview(item.id)}
            className="h-9 sm:h-8 px-3 rounded-xl text-xs font-medium transition-colors whitespace-nowrap"
            style={{ background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-secondary)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-text-primary)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-secondary)')}
          >
            {t('actions.preview')}
          </button>
        )}

        {/* Botão de eliminar */}
        <button
          onClick={() => onDelete(item.id)}
          disabled={isDeleting}
          title={t('actions.delete')}
          className="p-2 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ color: 'var(--ff-text-muted)' }}
          onMouseEnter={e => {
            e.currentTarget.style.color = 'var(--ff-expense)'
            e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-expense) 10%, transparent)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.color = 'var(--ff-text-muted)'
            e.currentTarget.style.background = 'transparent'
          }}
        >
          {isDeleting
            ? <Loader2 size={15} className="animate-spin" />
            : <Trash2 size={15} />
          }
        </button>
      </div>
    </div>
  )
}

export default function ImportsPage() {
  const navigate                                    = useNavigate()
  const { t }                                       = useTranslation('accounts')
  const { t: tImports }                             = useTranslation('imports')
  const { data: imports = [], isLoading, refetch } = useImports()
  const { data: accounts = [] }                    = useAccounts()
  const { mutate: upload, isPending }              = useUploadOFX()
  const { mutate: deleteImport, isPending: isDeleting } = useDeleteImport()
  const [uploading, setUploading]                  = useState(false)
  const [mode, setMode]                          = useState<ImportMode>('ofx')
  // Conta de destino, escolhida antes do arquivo e valendo para OFX, CSV e texto colado.
  // '' = OFX: reconhecer pelo arquivo (conta já aprendida, depois a principal) · CSV: conta principal
  const [accountId, setAccountId]                  = useState('')
  const [refreshing, setRefreshing]                = useState(false)
  // Texto colado que já virou arquivo: segue para o formato detectado já escolhido
  const [pastedFile, setPastedFile]                = useState<File | undefined>()

  function selectMode(next: ImportMode) {
    setPastedFile(undefined)
    setMode(next)
  }
  // Importação aguardando a confirmação do usuário para ser excluída
  const [importToDelete, setImportToDelete]        = useState<BankImportDto | null>(null)

  // Texto colado nunca é reconhecido pelo banco (o servidor ignora o código da conta que vem no texto), então
  // "Reconhecer automaticamente" não vale para ele: a conta é obrigatória na aba "Colar texto" e depois, na aba
  // do formato, enquanto o texto colado espera para ser enviado.
  const accountRequired = mode === 'paste' || (mode === 'ofx' && !!pastedFile)
  // Com uma conta só não há o que escolher
  const onlyAccountId   = accounts.length === 1 ? accounts[0].id : ''
  const destinationId   = accountId || (accountRequired ? onlyAccountId : '')
  // Sem nenhuma conta cadastrada o seletor nem aparece e o servidor usa a conta principal
  const accountChosen   = accounts.length === 0 || destinationId !== ''

  // Informa como a conta foi decidida, para o utilizador poder corrigir antes de confirmar, e abre o preview
  function openPreview(result: BankImportDto) {
    const name = result.accountName ?? ''
    if (result.accountResolution === 'Recognized')
      toast.info(t('import.recognized', { name }))
    else if (result.accountResolution === 'Learned')
      toast.info(t('import.learned', { name }))
    else if (result.accountResolution === 'Defaulted')
      toast.info(t('import.defaulted', { name }))
    navigate(`/imports/${result.id}/preview`)
  }

  function handleFileSelect(file: File) {
    setUploading(true)
    // O texto colado vira um arquivo em memória (pastedFile): é ele que o servidor não deve reconhecer por código
    const pasted = !!pastedFile && file === pastedFile
    upload({ file, accountId: destinationId || undefined, pasted: pasted || undefined }, {
      onSuccess: (result) => {
        setUploading(false)
        toast.success(tImports('toast.uploaded'))
        openPreview(result)
      },
      onError: (error) => {
        setUploading(false)
        // A API diz o motivo (ex.: o arquivo pertence a outra conta): mostra isso em vez do aviso genérico
        toast.error(getApiErrorMessage(error, tImports('toast.uploadError')))
      },
    })
  }

  // Só exclui depois de confirmar no diálogo: importação concluída leva os lançamentos criados junto
  function confirmDelete() {
    const target = importToDelete
    if (!target) return

    deleteImport(target.id, {
      onSuccess: () => {
        setImportToDelete(null)
        toast.success(tImports(target.imported > 0 ? 'toast.deletedWithTransactions' : 'toast.deleted'))
      },
      onError: () => {
        setImportToDelete(null)
        toast.error(tImports('toast.deleteError'))
      },
    })
  }

  // A lista só muda quando algo mudou no servidor; o giro mínimo mostra que o clique foi atendido
  async function handleRefresh() {
    setRefreshing(true)
    await Promise.all([refetch(), new Promise(resolve => setTimeout(resolve, REFRESH_MIN_MS))])
    setRefreshing(false)
  }

  const isEmpty = !isLoading && imports.length === 0

  return (
    <div className="space-y-6">

      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
            {tImports('page.title')}
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
            {tImports(CSV_IMPORT_ENABLED ? 'page.subtitle' : 'page.subtitleOfxOnly')}
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          aria-busy={refreshing}
          className="flex items-center gap-2 h-9 px-3 rounded-xl text-sm transition-colors disabled:cursor-wait"
          style={{ color: 'var(--ff-text-muted)' }}
          onMouseEnter={e => {
            e.currentTarget.style.color = 'var(--ff-text-primary)'
            e.currentTarget.style.background = 'var(--ff-bg-elevated)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.color = 'var(--ff-text-muted)'
            e.currentTarget.style.background = 'transparent'
          }}
        >
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? tImports('page.refreshing') : tImports('page.refresh')}
        </button>
      </div>

      {/* Upload */}
      <div
        className="p-6 rounded-2xl"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Upload size={16} style={{ color: 'var(--ff-brand-ink)' }} />
            <h2 className="text-sm font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
              {tImports('page.newFile')}
            </h2>
          </div>

          {/* Formato do arquivo */}
          <div
            role="tablist"
            aria-label={tImports('page.formatLabel')}
            className="inline-flex p-0.5 rounded-xl"
            style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)' }}
          >
            {importModes().map(m => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => selectMode(m)}
                className="h-8 px-4 rounded-[10px] text-xs font-semibold transition-colors"
                style={
                  mode === m
                    ? { background: 'var(--ff-brand-soft)', color: 'var(--ff-brand-ink)' }
                    : { color: 'var(--ff-text-muted)' }
                }
              >
                {m === 'paste' ? tImports('paste.tab') : m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Conta: escolhida antes do arquivo, para qualquer formato */}
        {accounts.length > 0 && (
          <div className="space-y-1.5 mb-4 sm:max-w-md">
            <label htmlFor="import-account" className="text-xs font-medium" style={{ color: 'var(--ff-text-secondary)' }}>
              {t('import.question')}
            </label>
            <AccountSelect
              id="import-account"
              value={destinationId}
              onChange={setAccountId}
              emptyOption={accountRequired ? undefined : mode === 'csv' ? 'default' : 'auto'}
              placeholder={accountRequired ? t('import.choose') : undefined}
              disabled={isPending || uploading}
            />
            <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
              {mode === 'csv' ? tImports('csv.accountHint') : t(accountRequired ? 'import.pasteHint' : 'import.hint')}
            </p>
          </div>
        )}

        {mode === 'ofx' && (
          <OFXUploadZone
            onFileSelect={handleFileSelect}
            isLoading={isPending || uploading}
            initialFile={pastedFile}
          />
        )}
        {mode === 'csv' && <CsvImport onImported={openPreview} accountId={accountId} initialFile={pastedFile} />}
        {mode === 'paste' && (
          <PasteImport
            accountChosen={accountChosen}
            onReady={(format, file) => {
              setPastedFile(file)
              setMode(format)
            }}
          />
        )}
      </div>

      {/* Histórico */}
      <div>
        <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--ff-text-primary)' }}>
          {tImports('history.title')}
        </h2>

        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={24} className="animate-spin" style={{ color: 'var(--ff-brand-ink)' }} />
          </div>
        )}

        {isEmpty && (
          <div className="flex flex-col items-center justify-center py-16 space-y-3">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ background: 'var(--ff-bg-card)' }}
            >
              <FileText size={24} style={{ color: 'var(--ff-text-muted)' }} />
            </div>
            <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>
              {tImports('history.empty')}
            </p>
          </div>
        )}

        {!isLoading && !isEmpty && (
          <div className="space-y-2">
            {imports.map(item => (
              <ImportHistoryRow
                key={item.id}
                item={item}
                accountColor={accounts.find(a => a.id === item.accountId)?.color}
                onPreview={id => navigate(`/imports/${id}/preview`)}
                onDelete={id => setImportToDelete(imports.find(i => i.id === id) ?? null)}
                isDeleting={isDeleting && importToDelete?.id === item.id}
              />
            ))}
          </div>
        )}
      </div>

      {importToDelete && (
        <DeleteImportDialog
          item={importToDelete}
          isDeleting={isDeleting}
          onConfirm={confirmDelete}
          onClose={() => setImportToDelete(null)}
        />
      )}
    </div>
  )
}