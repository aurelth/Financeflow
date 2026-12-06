import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useTranslation } from 'react-i18next'
import CategoryForm from './CategoryForm'
import SubcategoryForm from './SubcategoryForm'
import DeleteCategoryDialog from './DeleteCategoryDialog'
import DeleteSubcategoryDialog from './DeleteSubcategoryDialog'
import {
  useCreateCategory, useUpdateCategory, useDeleteCategory,
  useCreateSubcategory, useUpdateSubcategory, useDeleteSubcategory,
} from '../api/useCategories'
import type { Category, Subcategory } from '../types/category.types'

export type ModalState =
  | { type: 'create-category' }
  | { type: 'edit-category';      category: Category }
  | { type: 'delete-category';    category: Category }
  | { type: 'create-subcategory'; category: Category }
  | { type: 'edit-subcategory';   category: Category; subcategory: Subcategory }
  | { type: 'delete-subcategory'; category: Category; subcategory: Subcategory }
  | null

interface CategoryModalProps {
  state:   ModalState
  onClose: () => void
}

// Chave de tradução (namespace categories) do título de cada modal
const TITLE_KEYS: Record<NonNullable<ModalState>['type'], string> = {
  'create-category':    'actions.add',
  'edit-category':      'actions.edit',
  'delete-category':    'actions.delete',
  'create-subcategory': 'actions.addSubcategory',
  'edit-subcategory':   'actions.editSubcategory',
  'delete-subcategory': 'actions.deleteSubcategory',
}

export default function CategoryModal({ state, onClose }: CategoryModalProps) {
  const { t } = useTranslation('categories')
  const createCategory    = useCreateCategory()
  const updateCategory    = useUpdateCategory(state?.type === 'edit-category' ? state.category.id : '')
  const deleteCategory    = useDeleteCategory()
  const createSubcategory = useCreateSubcategory(state?.type === 'create-subcategory' ? state.category.id : '')
  const updateSubcategory = useUpdateSubcategory(
    state?.type === 'edit-subcategory' ? state.category.id : '',
    state?.type === 'edit-subcategory' ? state.subcategory.id : ''
  )
  const deleteSubcategory = useDeleteSubcategory(state?.type === 'delete-subcategory' ? state.category.id : '')

  const renderContent = () => {
    if (!state) return null
    switch (state.type) {
      case 'create-category':
        return <CategoryForm isPending={createCategory.isPending} onCancel={onClose} onSubmit={data => createCategory.mutate(data, { onSuccess: onClose })} />
      case 'edit-category':
        return <CategoryForm category={state.category} isPending={updateCategory.isPending} onCancel={onClose} onSubmit={data => updateCategory.mutate(data, { onSuccess: onClose })} />
      case 'delete-category':
        return <DeleteCategoryDialog category={state.category} isPending={deleteCategory.isPending} onCancel={onClose} onConfirm={() => deleteCategory.mutate(state.category.id, { onSuccess: onClose })} />
      case 'create-subcategory':
        return <SubcategoryForm isPending={createSubcategory.isPending} onCancel={onClose} onSubmit={data => createSubcategory.mutate(data, { onSuccess: onClose })} />
      case 'edit-subcategory':
        return <SubcategoryForm subcategory={state.subcategory} isPending={updateSubcategory.isPending} onCancel={onClose} onSubmit={data => updateSubcategory.mutate(data, { onSuccess: onClose })} />
      case 'delete-subcategory':
        return <DeleteSubcategoryDialog subcategory={state.subcategory} isPending={deleteSubcategory.isPending} onCancel={onClose} onConfirm={() => deleteSubcategory.mutate(state.subcategory.id, { onSuccess: onClose })} />
    }
  }

  return (
    <Dialog open={!!state} onOpenChange={open => !open && onClose()}>
      {/* Estilos com tokens da nova paleta */}
      <DialogContent
        className="sm:max-w-md"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)', color: 'var(--ff-text-primary)' }}
      >
        <DialogHeader>
          <DialogTitle style={{ color: 'var(--ff-text-primary)' }}>
            {state ? t(TITLE_KEYS[state.type]) : ''}
          </DialogTitle>
        </DialogHeader>
        {renderContent()}
      </DialogContent>
    </Dialog>
  )
}