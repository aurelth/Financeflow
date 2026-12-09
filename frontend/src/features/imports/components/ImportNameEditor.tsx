import { useEffect, useRef, useState } from 'react'
import { Check, Loader2, Pencil, X } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useRenameImport } from '../api/useImports'
import { IMPORT_NAME_MAX_LENGTH } from '../lib/importName'
import type { BankImportDto } from '../types/imports.types'

interface Props {
  item: BankImportDto
  // O que o histórico mostra hoje (nome do usuário ou o padrão) e o padrão sozinho
  displayName: string
  defaultName: string
}

const iconButton = 'flex-shrink-0 w-8 h-8 sm:w-7 sm:h-7 rounded-lg inline-flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed'

/**
 * Nome da importação no histórico, com o lápis para renomear no próprio lugar.
 * Enter salva, Esc cancela e salvar em branco (ou igual ao padrão) volta ao nome padrão.
 */
export default function ImportNameEditor({ item, displayName, defaultName }: Props) {
  const { t } = useTranslation('imports')
  const { mutate: rename, isPending } = useRenameImport()

  const [editing, setEditing] = useState(false)
  const [draft, setDraft]     = useState('')
  const inputRef              = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  function start() {
    setDraft(displayName)
    setEditing(true)
  }

  function cancel() {
    if (!isPending) setEditing(false)
  }

  function save() {
    const typed = draft.trim()
    // Escrever o próprio nome padrão é pedir o padrão: assim ele continua acompanhando idioma e dados do extrato
    const next = typed === defaultName ? '' : typed
    const current = item.customName?.trim() ?? ''

    if (next === current) {
      setEditing(false)
      return
    }

    rename({ id: item.id, name: next }, {
      onSuccess: () => {
        setEditing(false)
        toast.success(t('toast.renamed'))
      },
      onError: () => toast.error(t('toast.renameError')),
    })
  }

  if (!editing) {
    return (
      <div className="flex items-start gap-1 min-w-0">
        <p
          className="text-sm font-medium break-words min-w-0"
          style={{ color: 'var(--ff-text-primary)' }}
          title={t('history.originalFile', { name: item.fileName })}
        >
          {displayName}
        </p>
        <button
          type="button"
          onClick={start}
          aria-label={t('history.rename')}
          title={t('history.rename')}
          className={`${iconButton} -my-1`}
          style={{ color: 'var(--ff-text-muted)' }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-text-primary)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
        >
          <Pencil size={13} />
        </button>
      </div>
    )
  }

  return (
    <form
      onSubmit={e => { e.preventDefault(); save() }}
      className="space-y-1"
    >
      <div className="flex items-center gap-1.5">
        <input
          ref={inputRef}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onFocus={e => e.currentTarget.select()}
          onKeyDown={e => {
            if (e.key === 'Escape') {
              e.preventDefault()
              cancel()
            }
          }}
          maxLength={IMPORT_NAME_MAX_LENGTH}
          placeholder={defaultName}
          aria-label={t('history.renameLabel')}
          disabled={isPending}
          className="flex-1 min-w-0 h-9 px-3 rounded-xl text-sm outline-none transition-colors focus:border-[var(--ff-brand)] disabled:opacity-60"
          style={{
            background: 'var(--ff-bg-elevated)',
            border:     '1px solid var(--ff-border)',
            color:      'var(--ff-text-primary)',
          }}
        />
        <button
          type="submit"
          disabled={isPending}
          aria-label={t('history.saveName')}
          title={t('history.saveName')}
          className={`${iconButton} w-9 h-9 sm:w-9 sm:h-9`}
          style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
        >
          {isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={15} />}
        </button>
        <button
          type="button"
          onClick={cancel}
          disabled={isPending}
          aria-label={t('history.cancelRename')}
          title={t('history.cancelRename')}
          className={`${iconButton} w-9 h-9 sm:w-9 sm:h-9`}
          style={{ background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-secondary)' }}
        >
          <X size={15} />
        </button>
      </div>
      <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
        {t('history.renameHint')}
      </p>
    </form>
  )
}
