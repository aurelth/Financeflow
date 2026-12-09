import type { Account, AccountReconciliation } from '../types/account.types'

/** Arredonda para centavos (evita 2882.5899999999997 em somas de decimais). */
export function roundCents(value: number): number {
  return Math.round(value * 100) / 100
}

export interface OpeningAdjustment {
  /** Diferença do extrato: positiva = faltam entradas no FinanceFlow. */
  difference:        number
  newInitialBalance: number
  newBalance:        number
}

/**
 * Efeito de somar a diferença da conciliação ao saldo inicial da conta (a data não muda).
 * Como o saldo atual é o saldo inicial mais os lançamentos, ele muda na mesma medida.
 */
export function computeOpeningAdjustment(account: Account, reconciliation: AccountReconciliation): OpeningAdjustment {
  const difference = reconciliation.difference ?? 0

  return {
    difference,
    newInitialBalance: roundCents(account.initialBalance + difference),
    newBalance:        roundCents(account.balance + difference),
  }
}
