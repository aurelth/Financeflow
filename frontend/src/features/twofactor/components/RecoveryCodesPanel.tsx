import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Copy, Download } from 'lucide-react'
import { copyText } from '../lib/clipboard'
import { primaryButtonStyle, secondaryButtonStyle } from './styles'

interface Props {
  codes:  string[]
  onDone: () => void
}

// Mostra os códigos de recuperação uma única vez: o botão de concluir só libera depois de o usuário confirmar que guardou
export default function RecoveryCodesPanel({ codes, onDone }: Props) {
  const { t } = useTranslation('twofactor')
  const [saved, setSaved] = useState(false)

  async function handleCopy() {
    const ok = await copyText(codes.join('\n'))
    if (ok) toast.success(t('recovery.copied'))
    else toast.error(t('recovery.copyError'))
  }

  function handleDownload() {
    const content = [t('recovery.fileHeader'), '', ...codes, '', t('recovery.fileNote'), ''].join('\n')
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'financeflow-recovery-codes.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
          {t('recovery.title')}
        </h3>
        <p className="text-sm mt-1" style={{ color: 'var(--ff-text-muted)' }}>
          {t('recovery.description')}
        </p>
      </div>

      <ul
        className="grid grid-cols-2 gap-2 rounded-xl p-4 font-mono text-sm"
        style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)', color: 'var(--ff-text-primary)' }}
      >
        {codes.map(code => (
          <li key={code} className="select-all tracking-wider">{code}</li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-2 px-4 h-9 rounded-xl text-sm font-medium"
          style={secondaryButtonStyle}
        >
          <Copy size={14} />{t('recovery.copy')}
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-2 px-4 h-9 rounded-xl text-sm font-medium"
          style={secondaryButtonStyle}
        >
          <Download size={14} />{t('recovery.download')}
        </button>
      </div>

      <label className="flex items-start gap-2 text-sm cursor-pointer" style={{ color: 'var(--ff-text-secondary)' }}>
        <input
          type="checkbox"
          checked={saved}
          onChange={e => setSaved(e.target.checked)}
          className="mt-0.5"
        />
        {t('recovery.confirm')}
      </label>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onDone}
          disabled={!saved}
          className="px-6 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
          style={primaryButtonStyle}
        >
          {t('recovery.done')}
        </button>
      </div>
    </div>
  )
}
