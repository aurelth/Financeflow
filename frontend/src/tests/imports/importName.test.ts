import { describe, it, expect } from 'vitest'
import {
  defaultImportName,
  formatShortDate,
  importDisplayName,
  IMPORT_NAME_MAX_LENGTH,
  statementPeriod,
} from '@/features/imports/lib/importName'

const base = {
  fileName: 'extrato-outubro.ofx',
  bankName: 'Nubank',
  customName: null,
  statementStart: '2026-10-01T00:00:00',
  statementEnd: '2026-10-31T00:00:00',
}

describe('formatShortDate', () => {
  it('deve formatar dia/mês/ano com dois dígitos em pt-BR', () => {
    expect(formatShortDate('2026-10-01T00:00:00', 'pt-BR')).toBe('01/10/26')
    expect(formatShortDate('2026-10-31T00:00:00', 'pt-BR')).toBe('31/10/26')
  })

  it('deve seguir a ordem do idioma da tela', () => {
    expect(formatShortDate('2026-10-01T00:00:00', 'en-US')).toBe('10/01/26')
    expect(formatShortDate('2026-10-31T00:00:00', 'es-ES')).toBe('31/10/26')
    expect(formatShortDate('2026-10-31T00:00:00', 'fr-FR')).toBe('31/10/26')
  })

  it('não deve deslocar o dia por causa do fuso do navegador', () => {
    // meia-noite do dia 1º jamais pode virar o dia 30 do mês anterior
    expect(formatShortDate('2026-11-01T00:00:00', 'pt-BR')).toBe('01/11/26')
    expect(formatShortDate('2026-01-01', 'pt-BR')).toBe('01/01/26')
    expect(formatShortDate('2026-12-31T23:59:59', 'pt-BR')).toBe('31/12/26')
  })

  it('deve devolver nulo para um texto que não é data', () => {
    expect(formatShortDate('', 'pt-BR')).toBeNull()
    expect(formatShortDate('ontem', 'pt-BR')).toBeNull()
    expect(formatShortDate('31/10/2026', 'pt-BR')).toBeNull()
  })
})

describe('statementPeriod', () => {
  it('deve juntar início e fim com " - "', () => {
    expect(statementPeriod(base, 'pt-BR')).toBe('01/10/26 - 31/10/26')
  })

  it('deve ser nulo quando falta uma das pontas', () => {
    expect(statementPeriod({ ...base, statementStart: null }, 'pt-BR')).toBeNull()
    expect(statementPeriod({ ...base, statementEnd: null }, 'pt-BR')).toBeNull()
    expect(statementPeriod({ ...base, statementStart: undefined, statementEnd: undefined }, 'pt-BR')).toBeNull()
  })

  it('deve ser nulo quando uma das datas é inválida', () => {
    expect(statementPeriod({ ...base, statementEnd: 'lixo' }, 'pt-BR')).toBeNull()
  })
})

describe('defaultImportName', () => {
  it('deve montar "Banco Extrato período"', () => {
    expect(defaultImportName(base, 'Extrato', 'pt-BR')).toBe('Nubank Extrato 01/10/26 - 31/10/26')
  })

  it('deve omitir o banco quando o arquivo não informa', () => {
    expect(defaultImportName({ ...base, bankName: null }, 'Extrato', 'pt-BR')).toBe('Extrato 01/10/26 - 31/10/26')
    expect(defaultImportName({ ...base, bankName: '   ' }, 'Extrato', 'pt-BR')).toBe('Extrato 01/10/26 - 31/10/26')
  })

  it('deve omitir o período quando o arquivo não informa', () => {
    expect(defaultImportName({ ...base, statementStart: null, statementEnd: null }, 'Extrato', 'pt-BR')).toBe('Nubank Extrato')
  })

  it('deve manter o nome do arquivo quando não há banco nem período (CSV, por exemplo)', () => {
    const csv = { fileName: 'movimento.csv', bankName: null, customName: null, statementStart: null, statementEnd: null }
    expect(defaultImportName(csv, 'Extrato', 'pt-BR')).toBe('movimento.csv')
  })

  it('deve usar a palavra e a data do idioma', () => {
    expect(defaultImportName(base, 'Statement', 'en-US')).toBe('Nubank Statement 10/01/26 - 10/31/26')
    expect(defaultImportName(base, 'Extracto', 'es-ES')).toBe('Nubank Extracto 01/10/26 - 31/10/26')
  })

  it('deve limpar espaços do nome do banco', () => {
    expect(defaultImportName({ ...base, bankName: '  Banco Inter ' }, 'Extrato', 'pt-BR')).toBe('Banco Inter Extrato 01/10/26 - 31/10/26')
  })
})

describe('importDisplayName', () => {
  it('deve preferir o nome que o usuário deu', () => {
    expect(importDisplayName({ ...base, customName: 'Nubank - outubro' }, 'Extrato', 'pt-BR')).toBe('Nubank - outubro')
  })

  it('deve ignorar um nome só de espaços e usar o padrão', () => {
    expect(importDisplayName({ ...base, customName: '   ' }, 'Extrato', 'pt-BR')).toBe('Nubank Extrato 01/10/26 - 31/10/26')
  })

  it('deve usar o padrão quando não há nome do usuário', () => {
    expect(importDisplayName(base, 'Extrato', 'pt-BR')).toBe('Nubank Extrato 01/10/26 - 31/10/26')
  })
})

describe('IMPORT_NAME_MAX_LENGTH', () => {
  it('deve ser o mesmo limite do back-end', () => {
    expect(IMPORT_NAME_MAX_LENGTH).toBe(120)
  })
})
