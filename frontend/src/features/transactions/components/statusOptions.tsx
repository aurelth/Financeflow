import { CalendarDays, Check, Clock } from 'lucide-react'
import type { SelectOption } from '@/components/ui/Select'
import { TransactionStatus } from '../types/transaction.types'

/**
 * Opções do campo Status (formulário, filtros e edição em lote).
 * Pago = verde · Pendente = laranja · Agendado = neutro (sem cor própria).
 */
export function getStatusOptions(): SelectOption[] {
  return [
    {
      value: String(TransactionStatus.Paid),
      label: 'Pago',
      color: 'var(--ff-status-paid)',
      icon:  <Check size={16} strokeWidth={2.5} aria-hidden />,
    },
    {
      value: String(TransactionStatus.Pending),
      label: 'Pendente',
      color: 'var(--ff-status-pending)',
      icon:  <Clock size={16} aria-hidden />,
    },
    {
      value: String(TransactionStatus.Scheduled),
      label: 'Agendado',
      icon:  <CalendarDays size={16} aria-hidden />,
    },
  ]
}
