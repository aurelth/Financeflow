import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useTransactionSelection } from '@/features/transactions/hooks/useTransactionSelection'
import { TransactionType } from '@/features/categories/types/category.types'
import { TransactionStatus, RecurrenceType, type Transaction } from '@/features/transactions/types/transaction.types'

function tx(id: string, overrides: Partial<Transaction> = {}): Transaction {
  return {
    id,
    amount:          10,
    type:            TransactionType.Income,
    date:            '2026-11-27T00:00:00Z',
    description:     `Lançamento ${id}`,
    status:          TransactionStatus.Paid,
    isRecurring:     false,
    recurrenceType:  RecurrenceType.None,
    attachmentPath:  null,
    attachmentName:  null,
    tags:            [],
    categoryId:      'cat-1',
    categoryName:    'Outros',
    categoryIcon:    'ellipsis',
    categoryColor:   '#6b7280',
    subcategoryId:   null,
    subcategoryName: null,
    createdAt:       '2026-11-27T00:00:00Z',
    updatedAt:       null,
    ...overrides,
  } as Transaction
}

const page1 = [tx('a'), tx('b'), tx('c')]
const page2 = [tx('d'), tx('e')]

describe('useTransactionSelection', () => {
  it('começa sem nada selecionado', () => {
    const { result } = renderHook(() => useTransactionSelection(page1))

    expect(result.current.selectedIds.size).toBe(0)
    expect(result.current.selectedTransactions).toEqual([])
  })

  it('marca e desmarca um lançamento da página', () => {
    const { result } = renderHook(() => useTransactionSelection(page1))

    act(() => result.current.toggle('b'))
    expect([...result.current.selectedIds]).toEqual(['b'])
    expect(result.current.selectedTransactions.map(t => t.id)).toEqual(['b'])

    act(() => result.current.toggle('b'))
    expect(result.current.selectedIds.size).toBe(0)
  })

  it('mantém os marcados ao trocar de página e soma os da página nova', () => {
    const { result, rerender } = renderHook(({ items }) => useTransactionSelection(items), { initialProps: { items: page1 } })

    act(() => result.current.toggle('a'))
    act(() => result.current.toggle('c'))

    rerender({ items: page2 })
    expect([...result.current.selectedIds].sort()).toEqual(['a', 'c'])

    act(() => result.current.toggle('e'))
    expect(result.current.selectedTransactions.map(t => t.id)).toEqual(['a', 'c', 'e'])
  })

  it('desmarca na página atual um lançamento marcado em outra página que voltou a aparecer', () => {
    const { result, rerender } = renderHook(({ items }) => useTransactionSelection(items), { initialProps: { items: page1 } })
    act(() => result.current.toggle('a'))

    rerender({ items: page2 })
    rerender({ items: page1 })
    act(() => result.current.toggle('a'))

    expect(result.current.selectedIds.size).toBe(0)
  })

  it('ignora o clique num id que não está na página atual e ainda não estava marcado', () => {
    const { result } = renderHook(() => useTransactionSelection(page1))

    act(() => result.current.toggle('zzz'))

    expect(result.current.selectedIds.size).toBe(0)
  })

  it('usa a versão mais recente do lançamento quando ele está na página atual', () => {
    const { result, rerender } = renderHook(({ items }) => useTransactionSelection(items), { initialProps: { items: page1 } })
    act(() => result.current.toggle('a'))

    // o lançamento foi editado e a página recarregou
    rerender({ items: [tx('a', { description: 'Editado', type: TransactionType.Expense }), tx('b'), tx('c')] })

    expect(result.current.selectedTransactions[0].description).toBe('Editado')
    expect(result.current.selectedTransactions[0].type).toBe(TransactionType.Expense)
  })

  it('guarda a última versão conhecida de quem está em outra página', () => {
    const { result, rerender } = renderHook(({ items }) => useTransactionSelection(items), { initialProps: { items: page1 } })
    act(() => result.current.toggle('a'))

    rerender({ items: page2 })

    expect(result.current.selectedTransactions[0]).toMatchObject({ id: 'a', description: 'Lançamento a' })
  })

  describe('toggleAll (caixa do cabeçalho)', () => {
    it('marca todas as linhas da página', () => {
      const { result } = renderHook(() => useTransactionSelection(page1))

      act(() => result.current.toggleAll())

      expect([...result.current.selectedIds].sort()).toEqual(['a', 'b', 'c'])
    })

    it('completa a marcação quando só parte da página estava marcada', () => {
      const { result } = renderHook(() => useTransactionSelection(page1))
      act(() => result.current.toggle('a'))

      act(() => result.current.toggleAll())

      expect(result.current.selectedIds.size).toBe(3)
    })

    it('desmarca só as linhas da página atual, preservando as de outras páginas', () => {
      const { result, rerender } = renderHook(({ items }) => useTransactionSelection(items), { initialProps: { items: page1 } })
      act(() => result.current.toggleAll())
      rerender({ items: page2 })
      act(() => result.current.toggleAll())
      expect(result.current.selectedIds.size).toBe(5)

      act(() => result.current.toggleAll())

      expect([...result.current.selectedIds].sort()).toEqual(['a', 'b', 'c'])
    })

    it('não faz nada numa página vazia', () => {
      const { result } = renderHook(() => useTransactionSelection([]))

      act(() => result.current.toggleAll())

      expect(result.current.selectedIds.size).toBe(0)
    })
  })

  it('remove um lançamento da seleção (ex.: foi excluído) sem mexer nos outros', () => {
    const { result } = renderHook(() => useTransactionSelection(page1))
    act(() => result.current.toggleAll())

    act(() => result.current.remove('b'))

    expect([...result.current.selectedIds].sort()).toEqual(['a', 'c'])
  })

  it('não muda o estado ao remover quem não estava selecionado', () => {
    const { result } = renderHook(() => useTransactionSelection(page1))
    act(() => result.current.toggle('a'))
    const before = result.current.selectedIds

    act(() => result.current.remove('zzz'))

    expect(result.current.selectedIds).toBe(before)
  })

  it('limpa tudo, inclusive o que estava em outras páginas', () => {
    const { result, rerender } = renderHook(({ items }) => useTransactionSelection(items), { initialProps: { items: page1 } })
    act(() => result.current.toggleAll())
    rerender({ items: page2 })
    act(() => result.current.toggle('d'))

    act(() => result.current.clear())

    expect(result.current.selectedIds.size).toBe(0)
    expect(result.current.selectedTransactions).toEqual([])
  })
})
