import { useState } from 'react'
import { useTranslation, Trans } from 'react-i18next'
import { Plus, Pencil, Trash2, Loader2 } from 'lucide-react'
import {
  useAdminCategories,
  useCreateDefaultCategory,
  useUpdateDefaultCategory,
  useDeleteDefaultCategory,
} from '../api/useAdmin'
import type { AdminCategory, CreateDefaultCategoryRequest, UpdateDefaultCategoryRequest } from '../types/admin.types'
import CategoryIcon from '@/features/categories/components/CategoryIcon'
import Select from '@/components/ui/Select'
import { useLocale } from '@/hooks/useLocale'

const ICONS = [
  'utensils', 'car', 'heart-pulse', 'house', 'graduation-cap',
  'gamepad-2', 'shirt', 'monitor', 'ellipsis', 'briefcase',
  'laptop', 'trending-up', 'star', 'shopping-cart', 'music',
  'plane', 'coffee', 'dumbbell', 'pet', 'gift', 'undo-2',
]

const inputStyle: React.CSSProperties = {
  width:        '100%',
  background:   'var(--ff-bg-elevated)',
  border:       '1px solid var(--ff-border)',
  borderRadius: '10px',
  padding:      '9px 14px',
  color:        'var(--ff-text-primary)',
  fontSize:     '14px',
  outline:      'none',
}

const labelStyle: React.CSSProperties = {
  display:      'block',
  fontSize:     '12px',
  fontWeight:   500,
  color:        'var(--ff-text-muted)',
  marginBottom: '4px',
}

type FormMode = 'create' | 'edit'

interface CategoryFormState {
  name:  string
  icon:  string
  color: string
  type:  'Expense' | 'Income'
}

const defaultForm: CategoryFormState = {
  name:  '',
  icon:  'ellipsis',
  color: '#10b981',
  type:  'Expense',
}

export default function AdminCategoriesPage() {
  const { t } = useTranslation('admin')
  const { language, formatDate } = useLocale()
  const [showForm,      setShowForm]      = useState(false)
  const [formMode,      setFormMode]      = useState<FormMode>('create')
  const [editingId,     setEditingId]     = useState<string | null>(null)
  const [form,          setForm]          = useState<CategoryFormState>(defaultForm)
  const [deleteTarget,  setDeleteTarget]  = useState<AdminCategory | null>(null)
  const [filterType,    setFilterType]    = useState<'All' | 'Expense' | 'Income'>('All')

  const { data: categories, isLoading } = useAdminCategories()
  const createCategory = useCreateDefaultCategory()
  const updateCategory = useUpdateDefaultCategory()
  const deleteCategory = useDeleteDefaultCategory()

  const filtered = categories
    ?.filter(c => filterType === 'All' ? true : c.type === filterType)
    .sort((a, b) => a.name.localeCompare(b.name, language))

  function openCreate() {
    setForm(defaultForm)
    setFormMode('create')
    setEditingId(null)
    setShowForm(true)
  }

  function openEdit(cat: AdminCategory) {
    setForm({ name: cat.name, icon: cat.icon, color: cat.color, type: cat.type })
    setFormMode('edit')
    setEditingId(cat.id)
    setShowForm(true)
  }

  function handleSubmit() {
    if (!form.name.trim()) return

    if (formMode === 'create') {
      createCategory.mutate(form as CreateDefaultCategoryRequest, {
        onSuccess: () => setShowForm(false),
      })
    } else if (editingId) {
      updateCategory.mutate(
        { id: editingId, ...form } as UpdateDefaultCategoryRequest & { id: string },
        { onSuccess: () => setShowForm(false) }
      )
    }
  }

  function handleDelete() {
    if (!deleteTarget) return
    deleteCategory.mutate(deleteTarget.id, {
      onSuccess: () => setDeleteTarget(null),
    })
  }

  const isPending =
    createCategory.isPending ||
    updateCategory.isPending ||
    deleteCategory.isPending

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ff-text-primary)' }}>
            {t('categories.title')}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ff-text-muted)' }}>
            {t('categories.subtitle')}
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-medium transition-colors"
          style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
          onMouseEnter={e => (e.currentTarget.style.background = 'var(--ff-brand-hover)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'var(--ff-brand)')}
        >
          <Plus size={16} />
          {t('categories.new')}
        </button>
      </div>

      {/* Filtro de tipo */}
      <div className="flex gap-2">
        {(['All', 'Expense', 'Income'] as const).map(type => {
          const labels = { All: t('categories.filters.all'), Expense: t('categories.filters.expense'), Income: t('categories.filters.income') }
          const active = filterType === type
          return (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className="px-4 py-2 rounded-xl text-sm font-medium transition-colors"
              style={{
                background: active ? 'var(--ff-brand-soft)' : 'var(--ff-bg-elevated)',
                color:      active ? 'var(--ff-brand-ink)'         : 'var(--ff-text-muted)',
                border:     active ? '1px solid color-mix(in srgb, var(--ff-brand) 30%, transparent)' : '1px solid var(--ff-border)',
              }}
            >
              {labels[type]}
            </button>
          )
        })}
      </div>

      {/* Lista */}
      <div
        className="rounded-2xl overflow-x-auto"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={24} className="animate-spin" style={{ color: 'var(--ff-brand-ink)' }} />
          </div>
        ) : (
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--ff-border)' }}>
                {(['icon', 'name', 'type', 'createdAt', 'actions'] as const).map(col => (
                  <th
                    key={col}
                    className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wide"
                    style={{ color: 'var(--ff-text-muted)' }}
                  >
                    {t(`categories.columns.${col}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered?.map(cat => (
                <tr key={cat.id} style={{ borderBottom: '1px solid var(--ff-border-subtle)' }}>
                  <td className="px-4 py-3">
                    {/* Usa CategoryIcon */}
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{ background: `${cat.color}22` }}
                    >
                      <CategoryIcon icon={cat.icon} color={cat.color} size={16} />
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium" style={{ color: 'var(--ff-text-primary)' }}>
                    {cat.name}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="px-2 py-0.5 rounded-full text-xs font-medium"
                      style={cat.type === 'Expense'
                        ? { background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)',  color: 'var(--ff-expense)', border: '1px solid color-mix(in srgb, var(--ff-expense) 20%, transparent)'  }
                        : { background: 'color-mix(in srgb, var(--ff-income) 10%, transparent)',  color: 'var(--ff-income)',  border: '1px solid color-mix(in srgb, var(--ff-income) 20%, transparent)'  }
                      }
                    >
                      {cat.type === 'Expense' ? t('categories.type.expense') : t('categories.type.income')}
                    </span>
                  </td>
                  <td className="px-4 py-3" style={{ color: 'var(--ff-text-muted)' }}>
                    {formatDate(cat.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEdit(cat)}
                        className="p-1.5 rounded-lg transition-colors"
                        title={t('common:actions.edit')}
                        style={{ color: 'var(--ff-text-muted)' }}
                        onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-brand-ink)')}
                        onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(cat)}
                        className="p-1.5 rounded-lg transition-colors"
                        title={t('common:actions.delete')}
                        style={{ color: 'var(--ff-text-muted)' }}
                        onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-expense)')}
                        onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal de formulário */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
          <div
            className="w-full max-w-md rounded-2xl shadow-[var(--ff-shadow-pop)]"
            style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
          >
            <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--ff-border)' }}>
              <h2 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
                {formMode === 'create' ? t('categories.form.createTitle') : t('categories.form.editTitle')}
              </h2>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div>
                <label style={labelStyle}>{t('categories.form.name')}</label>
                <input
                  id="category-name"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder={t('categories.form.namePlaceholder')}
                  style={inputStyle}
                  onFocus={e => (e.target.style.borderColor = 'var(--ff-brand)')}
                  onBlur={e  => (e.target.style.borderColor = 'var(--ff-border)')}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label style={labelStyle}>{t('categories.form.color')}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.color}
                      onChange={e => setForm(f => ({ ...f, color: e.target.value }))}
                      className="w-10 h-10 rounded-lg cursor-pointer border-0"
                      style={{ background: 'transparent' }}
                    />
                    <span className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
                      {form.color}
                    </span>
                  </div>
                </div>

                {formMode === 'create' && (
                  <div>
                    <label style={labelStyle}>{t('categories.form.type')}</label>
                    <Select
                      value={form.type}
                      onChange={v => setForm(f => ({ ...f, type: v as 'Expense' | 'Income' }))}
                      options={[
                        { value: 'Expense', label: t('categories.type.expense') },
                        { value: 'Income',  label: t('categories.type.income') },
                      ]}
                    />
                  </div>
                )}
              </div>

              <div>
                <label style={labelStyle}>{t('categories.form.icon')}</label>
                <div className="grid grid-cols-5 gap-2">
                  {ICONS.map(icon => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, icon }))}
                      className="h-10 rounded-lg flex items-center justify-center transition-colors"
                      style={{
                        background: form.icon === icon ? 'var(--ff-brand-soft)' : 'var(--ff-bg-elevated)',
                        border:     form.icon === icon ? '1px solid color-mix(in srgb, var(--ff-income) 30%, transparent)' : '1px solid var(--ff-border)',
                      }}
                      title={icon}
                    >
                      {/* Usa CategoryIcon no seletor de ícones */}
                      <CategoryIcon
                        icon={icon}
                        color={form.icon === icon ? 'var(--ff-brand-ink)' : 'var(--ff-text-muted)'}
                        size={16}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-3 px-6 py-4" style={{ borderTop: '1px solid var(--ff-border)' }}>
              <button
                onClick={() => setShowForm(false)}
                disabled={isPending}
                className="flex-1 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                style={{ background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-secondary)', border: '1px solid var(--ff-border)' }}
              >
                {t('common:actions.cancel')}
              </button>
              <button
                onClick={handleSubmit}
                disabled={isPending || !form.name.trim()}
                className="flex-1 h-10 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
                onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand-hover)' }}
                onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-brand)' }}
              >
                {isPending
                  ? <><Loader2 size={14} className="animate-spin" />{t('common:actions.saving')}</>
                  : formMode === 'create' ? t('categories.form.create') : t('categories.form.save')
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmação de exclusão */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
          <div
            className="w-full max-w-md rounded-2xl shadow-[var(--ff-shadow-pop)]"
            style={{ background: 'var(--ff-bg-card)', border: '1px solid color-mix(in srgb, var(--ff-expense) 30%, transparent)' }}
          >
            <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--ff-border)' }}>
              <h2 className="font-semibold" style={{ color: 'var(--ff-expense)' }}>
                {t('categories.delete.title')}
              </h2>
            </div>
            <div className="px-6 py-5">
              <p className="text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
                <Trans
                  t={t}
                  i18nKey="categories.delete.description"
                  values={{ name: deleteTarget.name }}
                  components={{ strong: <strong style={{ color: 'var(--ff-text-primary)' }} /> }}
                />
              </p>
            </div>
            <div className="flex gap-3 px-6 py-4" style={{ borderTop: '1px solid var(--ff-border)' }}>
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={isPending}
                className="flex-1 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                style={{ background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-secondary)', border: '1px solid var(--ff-border)' }}
              >
                {t('common:actions.cancel')}
              </button>
              <button
                onClick={handleDelete}
                disabled={isPending}
                className="flex-1 h-10 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                style={{ background: 'var(--ff-expense)', color: 'var(--ff-on-expense)' }}
                onMouseEnter={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-expense-hover)' }}
                onMouseLeave={e => { if (!isPending) e.currentTarget.style.background = 'var(--ff-expense)' }}
              >
                {isPending
                  ? <><Loader2 size={14} className="animate-spin" />{t('categories.delete.deleting')}</>
                  : t('categories.delete.confirm')
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}