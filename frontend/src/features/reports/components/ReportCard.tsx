import { Download, Loader2, AlertCircle, Clock, CheckCircle2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'
import api from '@/lib/axios'
import { ReportStatus } from '../types/report.types'
import { useDeleteReport } from '../api/useReports'
import type { Report } from '../types/report.types'

interface ReportCardProps {
  report: Report
}

// usa tokens da paleta
const statusConfig = {
  [ReportStatus.Pending]: {
    labelKey: 'exports.status.pending',    icon: Clock,
    color: 'var(--ff-pending)',
    bg:    'color-mix(in srgb, var(--ff-pending) 8%, transparent)', border: 'color-mix(in srgb, var(--ff-pending) 20%, transparent)',
  },
  [ReportStatus.Processing]: {
    labelKey: 'exports.status.processing', icon: Loader2,
    color: 'var(--ff-scheduled)',
    bg:    'color-mix(in srgb, var(--ff-scheduled) 8%, transparent)', border: 'color-mix(in srgb, var(--ff-scheduled) 20%, transparent)',
  },
  [ReportStatus.Completed]: {
    labelKey: 'exports.status.completed',  icon: CheckCircle2,
    color: 'var(--ff-income)',
    bg:    'color-mix(in srgb, var(--ff-income) 8%, transparent)', border: 'color-mix(in srgb, var(--ff-income) 20%, transparent)',
  },
  [ReportStatus.Failed]: {
    labelKey: 'exports.status.failed',     icon: AlertCircle,
    color: 'var(--ff-expense)',
    bg:    'color-mix(in srgb, var(--ff-expense) 8%, transparent)', border: 'color-mix(in srgb, var(--ff-expense) 20%, transparent)',
  },
}

export default function ReportCard({ report }: ReportCardProps) {
  const { t } = useTranslation('reports')
  const { formatDate: formatLocaleDate, formatMonthName } = useLocale()

  // A API manda UTC sem sufixo; a data é exibida no fuso do navegador
  const formatDate = (dateStr: string) =>
    formatLocaleDate(new Date(dateStr.endsWith('Z') ? dateStr : `${dateStr}Z`))

  const config     = statusConfig[report.status]
  const StatusIcon = config.icon
  const isReady    = report.status === ReportStatus.Completed
  const [confirmDelete, setConfirmDelete] = useState(false)
  const deleteReport = useDeleteReport()

  async function handleDownload() {
    try {
      const response = await api.get(`/api/reports/${report.id}/download`, { responseType: 'blob' })
      const url  = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href     = url
      link.download = report.fileName ?? 'relatorio.csv'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch {
      toast.error(t('exports.downloadError'))
    }
  }

  return (
    <div
      className="rounded-2xl p-5 flex items-center justify-between gap-4 transition-colors"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--ff-border-strong)')}
      onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--ff-border)')}
    >
      {/* Info */}
      <div className="flex items-center gap-4">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: 'var(--ff-brand-soft)', border: '1px solid color-mix(in srgb, var(--ff-income) 20%, transparent)' }}
        >
          <span className="text-xs font-bold" style={{ color: 'var(--ff-brand-ink)' }}>CSV</span>
        </div>
        <div>
          <p className="font-medium text-sm" style={{ color: 'var(--ff-text-primary)' }}>
            {t('exports.cardTitle', { period: `${formatMonthName(report.month)} ${report.year}` })}
          </p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ff-text-muted)' }}>
            {t('exports.requestedOn', { date: formatDate(report.createdAt) })}
            {report.completedAt && (
              <span> · {t('exports.completedOn', { date: formatDate(report.completedAt) })}</span>
            )}
          </p>
        </div>
      </div>

      {/* Status e ações */}
      <div className="flex items-center gap-3 flex-shrink-0">
        <span
          className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full"
          style={{ background: config.bg, border: `1px solid ${config.border}`, color: config.color }}
        >
          <StatusIcon
            size={12}
            className={report.status === ReportStatus.Processing ? 'animate-spin' : ''}
          />
          {t(config.labelKey)}
        </span>

        {isReady && report.fileName && (
          <button
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors"
            style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-brand-hover)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'var(--ff-brand)')}
          >
            <Download size={12} />
            {t('exports.downloadCsv')}
          </button>
        )}

        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            className="p-1.5 rounded-lg transition-all"
            style={{ color: 'var(--ff-text-muted)' }}
            onMouseEnter={e => {
              e.currentTarget.style.color = 'var(--ff-expense)'
              e.currentTarget.style.background = 'var(--ff-bg-elevated)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.color = 'var(--ff-text-muted)'
              e.currentTarget.style.background = 'transparent'
            }}
            title={t('exports.removeTitle')}
          >
            <Trash2 size={14} />
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>{t('exports.confirm')}</span>
            <button
              onClick={() => deleteReport.mutate(report.id, { onSettled: () => setConfirmDelete(false) })}
              disabled={deleteReport.isPending}
              className="text-xs px-2 py-1 rounded-lg transition-colors"
              style={{ background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)', color: 'var(--ff-expense)', border: '1px solid color-mix(in srgb, var(--ff-expense) 20%, transparent)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-expense) 20%, transparent)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'color-mix(in srgb, var(--ff-expense) 10%, transparent)')}
            >
              {deleteReport.isPending ? t('common:actions.removing') : t('exports.confirmYes')}
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="text-xs px-2 py-1 rounded-lg transition-colors"
              style={{ background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-muted)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-border)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
            >
              {t('exports.confirmNo')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}