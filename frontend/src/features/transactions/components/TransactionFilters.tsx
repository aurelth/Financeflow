import { Search, X } from 'lucide-react'
import { TransactionType } from '../../categories/types/category.types'
import { TransactionStatus, type GetTransactionsQuery } from '../types/transaction.types'
import type { Category } from '../../categories/types/category.types'
import CategorySelect from './CategorySelect'
import Select from '@/components/ui/Select'
import DatePicker from '@/components/ui/DatePicker'
import { getStatusOptions } from './statusOptions'
import AccountSelect from '@/features/accounts/components/AccountSelect'

interface TransactionFiltersProps {
  filters:    GetTransactionsQuery
  categories: Category[]
  onChange:   (filters: GetTransactionsQuery) => void
  onClear:    () => void
}

// Estilos inline dos inputs com tokens
const inputStyle: React.CSSProperties = {
  background:  'var(--ff-bg-elevated)',
  border:      '1px solid var(--ff-border)',
  color:       'var(--ff-text-primary)',
  borderRadius: '12px',
  height:      '40px',
  padding:     '0 12px',
  fontSize:    '14px',
  width:       '100%',
  minWidth:    0,
  outline:     'none',
  transition:  'border-color 0.15s',
}

export default function TransactionFilters({ filters, categories, onChange, onClear }: TransactionFiltersProps) {
  const hasFilters = Object.values(filters).some(v =>
    v !== undefined && v !== '' && v !== 1 && v !== 20
  )

  return (
    <div
      className="rounded-xl p-4 space-y-3"
      style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">

        {/* Pesquisa */}
        <div className="relative col-span-2 lg:col-span-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ff-text-muted)' }} />
          <input
            type="text"
            placeholder="Pesquisar..."
            value={filters.search ?? ''}
            onChange={e => onChange({ ...filters, search: e.target.value || undefined })}
            style={{ ...inputStyle, paddingLeft: '34px' }}
            onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
            onBlur={e => (e.target.style.borderColor = 'var(--ff-border)')}
          />
        </div>

        {/* Tipo */}
        <div className="col-span-2 sm:col-span-1 min-w-0">
          <Select
            size="sm"
            aria-label="Tipo"
            value={filters.type ? String(filters.type) : ''}
            onChange={v => onChange({ ...filters, type: v ? Number(v) as TransactionType : undefined })}
            options={[
              { value: '', label: 'Todos os tipos' },
              { value: String(TransactionType.Income),   label: 'Receita' },
              { value: String(TransactionType.Expense),  label: 'Despesa' },
              { value: String(TransactionType.Transfer), label: 'Transferência' },
            ]}
          />
        </div>

        {/* Status */}
        <div className="col-span-2 sm:col-span-1 min-w-0">
          <Select
            size="sm"
            aria-label="Status"
            value={filters.status ? String(filters.status) : ''}
            onChange={v => onChange({ ...filters, status: v ? Number(v) as TransactionStatus : undefined })}
            options={[{ value: '', label: 'Todos os status' }, ...getStatusOptions()]}
          />
        </div>

        {/* Categoria */}
        <div className="col-span-2 lg:col-span-1 min-w-0">
          <CategorySelect
            categories={categories}
            value={filters.categoryId ?? ''}
            onChange={categoryId => onChange({ ...filters, categoryId: categoryId || undefined, subcategoryId: undefined })}
            nullable
            nullLabel="Todas as categorias"
          />
        </div>

        {/* Conta — oculta quando só existe uma */}
        <div className="col-span-2 lg:col-span-1 min-w-0 empty:hidden">
          <AccountSelect
            value={filters.accountId ?? ''}
            onChange={accountId => onChange({ ...filters, accountId: accountId || undefined })}
            emptyOption="all"
            hideWhenSingle
            size="sm"
          />
        </div>

        {/* Data início */}
        <div className="min-w-0">
          <DatePicker
            size="sm"
            clearable
            aria-label="Data inicial"
            placeholder="Data inicial"
            value={filters.dateFrom ?? ''}
            max={filters.dateTo}
            onChange={v => onChange({ ...filters, dateFrom: v || undefined })}
          />
        </div>

        {/* Data fim */}
        <div className="min-w-0">
          <DatePicker
            size="sm"
            clearable
            align="end"
            aria-label="Data final"
            placeholder="Data final"
            value={filters.dateTo ?? ''}
            min={filters.dateFrom}
            onChange={v => onChange({ ...filters, dateTo: v || undefined })}
          />
        </div>

        {/* Valor mínimo */}
        <input
          type="number"
          placeholder="Valor mínimo"
          value={filters.amountMin ?? ''}
          onChange={e => onChange({ ...filters, amountMin: e.target.value ? Number(e.target.value) : undefined })}
          style={inputStyle}
          onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
          onBlur={e => (e.target.style.borderColor = 'var(--ff-border)')}
        />

        {/* Valor máximo */}
        <input
          type="number"
          placeholder="Valor máximo"
          value={filters.amountMax ?? ''}
          onChange={e => onChange({ ...filters, amountMax: e.target.value ? Number(e.target.value) : undefined })}
          style={inputStyle}
          onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
          onBlur={e => (e.target.style.borderColor = 'var(--ff-border)')}
        />
      </div>

      {/* Limpar filtros */}
      {hasFilters && (
        <div className="flex justify-end">
          <button
            onClick={onClear}
            className="flex items-center gap-1.5 text-xs transition-colors"
            style={{ color: 'var(--ff-text-muted)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-text-primary)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
          >
            <X size={12} />
            Limpar filtros
          </button>
        </div>
      )}
    </div>
  )
}