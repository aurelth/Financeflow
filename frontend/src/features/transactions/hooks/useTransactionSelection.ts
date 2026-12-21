import { useCallback, useMemo, useState } from 'react'
import type { Transaction } from '../types/transaction.types'

/**
 * Seleção de lançamentos para as ações em lote. Guarda os lançamentos marcados (e não só os ids) para que a
 * seleção continue valendo ao trocar de página: a tabela só carrega a página atual, mas a edição e a remoção
 * em lote precisam saber o tipo e o vínculo de cada lançamento marcado, esteja ele em qual página estiver.
 * Quem usa limpa a seleção ao mudar os filtros, porque aí a lista é outra.
 */
export function useTransactionSelection(pageTransactions: Transaction[]) {
  const [selected, setSelected] = useState<ReadonlyMap<string, Transaction>>(new Map())

  const pageById = useMemo(
    () => new Map(pageTransactions.map(tx => [tx.id, tx])),
    [pageTransactions],
  )

  const selectedIds = useMemo<ReadonlySet<string>>(() => new Set(selected.keys()), [selected])

  // Um lançamento que está na página atual vale pela versão mais recente dela (editado, vinculado, etc.)
  const selectedTransactions = useMemo(
    () => Array.from(selected.values(), tx => pageById.get(tx.id) ?? tx),
    [selected, pageById],
  )

  const toggle = useCallback((id: string) => {
    setSelected(prev => {
      const next = new Map(prev)
      const onPage = pageById.get(id)
      if (next.has(id)) next.delete(id)
      else if (onPage) next.set(id, onPage)
      return next
    })
  }, [pageById])

  // A caixa do cabeçalho age só sobre as linhas da página atual: as marcadas em outras páginas ficam como estão
  const toggleAll = useCallback(() => {
    setSelected(prev => {
      const next = new Map(prev)
      const allSelected = pageTransactions.length > 0 && pageTransactions.every(tx => next.has(tx.id))
      for (const tx of pageTransactions) {
        if (allSelected) next.delete(tx.id)
        else next.set(tx.id, tx)
      }
      return next
    })
  }, [pageTransactions])

  const remove = useCallback((id: string) => {
    setSelected(prev => {
      if (!prev.has(id)) return prev
      const next = new Map(prev)
      next.delete(id)
      return next
    })
  }, [])

  const clear = useCallback(() => setSelected(new Map()), [])

  return { selectedIds, selectedTransactions, toggle, toggleAll, remove, clear }
}
