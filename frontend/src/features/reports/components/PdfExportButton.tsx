import { useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { FileText, X, Loader2 } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useDashboardSummary } from '@/features/dashboard/api/useDashboard'
import { useTransactions } from '@/features/transactions/api/useTransactions'
import MonthYearPicker from '@/components/ui/MonthYearPicker'
import ReportTemplate from './ReportTemplate'

interface PdfExportButtonProps {
  defaultMonth?: number
  defaultYear?:  number
}

export default function PdfExportButton({ defaultMonth, defaultYear }: PdfExportButtonProps) {
  const { t } = useTranslation('reports')
  const now       = new Date()
  const [showModal,  setShowModal]  = useState(false)
  const [month,      setMonth]      = useState(defaultMonth ?? now.getMonth() + 1)
  const [year,       setYear]       = useState(defaultYear  ?? now.getFullYear())
  const [generating, setGenerating] = useState(false)
  const templateRef = useRef<HTMLDivElement>(null)

  const dateFrom = new Date(year, month - 1, 1).toISOString().split('T')[0]
  const dateTo   = new Date(year, month, 0).toISOString().split('T')[0]

  const { data: summary } = useDashboardSummary({ month, year })
  const { data: txData }  = useTransactions({ page: 1, pageSize: 1000, dateFrom, dateTo })
  const transactions       = txData?.items ?? []

  async function handleGenerate() {
    if (!templateRef.current) return
    setGenerating(true)
    try {
      const html2pdf = (await import('html2pdf.js')).default
      const options  = {
        margin:      [10, 10, 10, 10] as [number, number, number, number],
        filename:    `FinanceFlow_${month}_${year}.pdf`,
        image:       { type: 'jpeg' as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF:       { unit: 'mm', format: 'a4', orientation: 'portrait' as const },
      }
      await html2pdf().set(options).from(templateRef.current).save()
      setShowModal(false)
    } catch (err) {
      console.error('Erro ao gerar PDF:', err)
    } finally {
      setGenerating(false)
    }
  }

  return (
    <>
      {/* Botão com tokens paleta */}
      <button
        onClick={() => setShowModal(true)}
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap"
        style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
        onMouseEnter={e => {
          e.currentTarget.style.background = 'var(--ff-bg-elevated)'
          e.currentTarget.style.color = 'var(--ff-text-primary)'
        }}
        onMouseLeave={e => {
          e.currentTarget.style.background = 'transparent'
          e.currentTarget.style.color = 'var(--ff-text-secondary)'
        }}
      >
        <FileText size={16} />
        {t('exports.pdf')}
      </button>

      {showModal && (
        <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
          <div
            className="w-full max-w-sm rounded-2xl shadow-[var(--ff-shadow-pop)]"
            style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
          >
            <div
              className="flex items-center justify-between px-6 py-4"
              style={{ borderBottom: '1px solid var(--ff-border)' }}
            >
              <h2 className="font-semibold text-lg" style={{ color: 'var(--ff-text-primary)' }}>
                {t('exports.pdf')}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg transition-all"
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
                <X size={18} />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div>
                <label
                  className="text-xs font-medium uppercase tracking-wide mb-2 block"
                  style={{ color: 'var(--ff-text-muted)' }}
                >
                  {t('exports.period')}
                </label>
                <MonthYearPicker
                  month={month}
                  year={year}
                  onChange={(m, y) => { setMonth(m); setYear(y) }}
                  maxMonth={now.getMonth() + 1}
                  maxYear={now.getFullYear()}
                />
              </div>
              <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
                {t('exports.pdfHint')}
              </p>
            </div>

            <div
              className="flex gap-3 px-6 py-4"
              style={{ borderTop: '1px solid var(--ff-border)' }}
            >
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
                style={{ border: '1px solid var(--ff-border)', color: 'var(--ff-text-secondary)' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-bg-elevated)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                {t('common:actions.cancel')}
              </button>
              <button
                onClick={handleGenerate}
                disabled={generating}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
                onMouseEnter={e => { if (!generating) e.currentTarget.style.background = 'var(--ff-brand-hover)' }}
                onMouseLeave={e => { if (!generating) e.currentTarget.style.background = 'var(--ff-brand)' }}
              >
                {generating
                  ? <><Loader2 size={14} className="animate-spin" />{t('exports.generating')}</>
                  : t('exports.generate')
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {showModal && createPortal(
        <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
          <ReportTemplate
            ref={templateRef}
            month={month}
            year={year}
            summary={summary}
            transactions={transactions}
          />
        </div>,
        document.body
      )}
    </>
  )
}