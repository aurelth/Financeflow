import { useState } from 'react'
import { Upload, FileText, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import AccountSelect from '@/features/accounts/components/AccountSelect'
import { useAccounts } from '@/features/accounts/api/useAccounts'

interface Props {
  onFileSelect: (file: File, accountId?: string) => void
  isLoading: boolean
  // Arquivo que já chega escolhido (ex.: texto colado na aba "Colar texto")
  initialFile?: File
}

export default function OFXUploadZone({ onFileSelect, isLoading, initialFile }: Props) {
  const { t } = useTranslation('accounts')
  const { t: tImports } = useTranslation('imports')
  // '' = reconhecer automaticamente (OFX → conta já aprendida → conta principal)
  const [accountId, setAccountId]   = useState('')
  const { data: accounts = [] }     = useAccounts()
  const showAccountQuestion         = accounts.length > 1
  const [dragging, setDragging]     = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(initialFile ?? null)
  const [error, setError]           = useState<string | null>(null)

  function validateAndSelect(file: File) {
    if (!file.name.toLowerCase().endsWith('.ofx')) {
      setError(tImports('upload.onlyOFX'))
      setSelectedFile(null)
      return
    }
    setError(null)
    setSelectedFile(file)
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) validateAndSelect(file)
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) validateAndSelect(file)
  }

  function handleUpload() {
    if (selectedFile) onFileSelect(selectedFile, accountId || undefined)
  }

  function handleClear() {
    setSelectedFile(null)
    setError(null)
  }

  return (
    <div className="space-y-4">
      {/* Zona de drop */}
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className="relative border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center gap-3 transition-colors cursor-pointer"
        style={{
          borderColor: dragging ? 'var(--ff-brand)' : 'var(--ff-border)',
          background:  dragging ? 'var(--ff-brand-soft)' : 'var(--ff-bg-card)',
        }}
        onClick={() => document.getElementById('ofx-input')?.click()}
      >
        <input
          id="ofx-input"
          type="file"
          accept=".ofx"
          className="hidden"
          onChange={onInputChange}
        />

        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center"
          style={{ background: 'var(--ff-bg-elevated)' }}
        >
          <Upload size={22} style={{ color: 'var(--ff-brand-ink)' }} />
        </div>

        <div className="text-center">
          <p className="text-sm font-medium" style={{ color: 'var(--ff-text-primary)' }}>
            {tImports('upload.drag')}
          </p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
            {tImports('upload.clickToSelect')}
          </p>
        </div>
      </div>

      {/* Erro */}
      {error && (
        <p className="text-xs px-1" style={{ color: 'var(--ff-expense)' }}>{error}</p>
      )}

      {/* Qual conta? — só aparece quando há mais de uma conta */}
      {selectedFile && !error && showAccountQuestion && (
        <div className="space-y-1.5">
          <label htmlFor="ofx-account" className="text-xs font-medium" style={{ color: 'var(--ff-text-secondary)' }}>
            {t('import.question')}
          </label>
          <AccountSelect
            id="ofx-account"
            value={accountId}
            onChange={setAccountId}
            emptyOption="auto"
          />
          <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>{t('import.hint')}</p>
        </div>
      )}

      {/* Arquivo selecionado */}
      {selectedFile && !error && (
        <div
          className="flex items-center justify-between px-4 py-3 rounded-xl"
          style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
        >
          <div className="flex items-center gap-3">
            <FileText size={18} style={{ color: 'var(--ff-brand-ink)' }} />
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--ff-text-primary)' }}>
                {selectedFile.name}
              </p>
              <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
                {(selectedFile.size / 1024).toFixed(1)} KB
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleClear}
              className="p-1.5 rounded-lg transition-colors"
              style={{ color: 'var(--ff-text-muted)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
            >
              <X size={15} />
            </button>
            <button
              onClick={handleUpload}
              disabled={isLoading}
              className="flex items-center gap-2 h-8 px-4 rounded-xl text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
              onMouseEnter={e => {
                if (!isLoading) e.currentTarget.style.background = 'var(--ff-brand-hover)'
              }}
              onMouseLeave={e => (e.currentTarget.style.background = 'var(--ff-brand)')}
            >
              {isLoading ? tImports('upload.sending') : tImports('upload.send')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}