import { describe, it, expect } from 'vitest'
import { IMPORTS_POLL_MS, importsRefetchInterval } from '@/features/imports/api/useImports'
import type { BankImportDto } from '@/features/imports/types/imports.types'

const NOW = new Date('2026-12-09T15:00:00Z').getTime()

function item(status: string, createdAt = '2026-12-09T14:59:00'): BankImportDto {
  return {
    id: 'imp-1', fileName: 'extrato.ofx', status: status as BankImportDto['status'],
    totalRecords: 0, imported: 0, duplicates: 0, errors: 0, errorMessage: null, createdAt,
  }
}

describe('importsRefetchInterval', () => {
  it('deve reler a cada 3 segundos enquanto há importação pendente ou processando', () => {
    expect(importsRefetchInterval([item('Pending')], NOW)).toBe(IMPORTS_POLL_MS)
    expect(importsRefetchInterval([item('Processing')], NOW)).toBe(3000)
  })

  it('deve entender o status também quando chega como número', () => {
    expect(importsRefetchInterval([item('1')], NOW)).toBe(3000)
    expect(importsRefetchInterval([item('2')], NOW)).toBe(3000)
  })

  it('deve continuar relendo se qualquer uma da lista estiver em andamento', () => {
    expect(importsRefetchInterval([item('Completed'), item('Pending'), item('Failed')], NOW)).toBe(3000)
  })

  it('não deve reler quando tudo já terminou', () => {
    expect(importsRefetchInterval([item('Completed'), item('Failed')], NOW)).toBe(false)
  })

  it('não deve reler sem dados ou com a lista vazia', () => {
    expect(importsRefetchInterval(undefined, NOW)).toBe(false)
    expect(importsRefetchInterval([], NOW)).toBe(false)
  })

  it('deve desistir de uma importação "em andamento" há mais de 10 minutos', () => {
    expect(importsRefetchInterval([item('Pending', '2026-12-09T14:49:00')], NOW)).toBe(false)
    expect(importsRefetchInterval([item('Pending', '2026-12-09T14:51:00')], NOW)).toBe(3000)
  })
})
