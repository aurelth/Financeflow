import { CalendarDays, Check, Clock } from 'lucide-react'
import type { TFunction } from 'i18next'
import type { SelectOption } from '@/components/ui/Select'
import { TransactionStatus } from '../types/transaction.types'

/**
 * Opções do campo Status (formulário, filtros e edição em lote).
 * Pago = verde · Pendente = laranja · Agendado = neutro (sem cor própria).
 */
export function getStatusOptions(t: TFunction): SelectOption[] {
  return [
    {
      value: String(TransactionStatus.Paid),
      label: t('status.paid'),
      color: 'var(--ff-status-paid)',
      icon:  <Check size={16} strokeWidth={2.5} aria-hidden />,
    },
    {
      value: String(TransactionStatus.Pending),
      label: t('status.pending'),
      color: 'var(--ff-status-pending)',
      icon:  <Clock size={16} aria-hidden />,
    },
    {
      value: String(TransactionStatus.Scheduled),
      label: t('status.scheduled'),
      icon:  <CalendarDays size={16} aria-hidden />,
    },
  ]
}
