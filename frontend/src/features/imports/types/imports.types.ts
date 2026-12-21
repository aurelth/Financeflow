import type { AccountResolution } from '@/features/accounts/types/account.types'

export type BankImportStatus = 'Pending' | 'Processing' | 'Completed' | 'Failed'

export type TransactionType = 'Income' | 'Expense'

// Por que uma linha do extrato foi marcada como duplicada
export type DuplicateReason = 'SameFitId' | 'SameContent' | 'PossibleManual'

// De onde veio a categoria sugerida: palavra-chave embutida ou regra aprendida com o próprio usuário
export type CategorySuggestionSource = 'Keyword' | 'Rule'

// Confiança do pareamento com um lançamento de outra conta
export type TransferMatchStatus = 'Auto' | 'Suggested'

// Lançamento de outra conta que parece ser a outra ponta da transferência
export interface TransferMatchDto {
  transactionId: string
  accountId?: string | null
  accountName?: string | null
  date: string
  amount: number
  description: string
  score: number
  status: TransferMatchStatus
  // Hoje é receita/despesa e vira transferência ao vincular
  willConvert: boolean
}

export interface BankImportDto {
  id: string
  fileName: string
  status: BankImportStatus
  totalRecords: number
  imported: number
  duplicates: number
  errors: number
  errorMessage: string | null
  createdAt: string
  accountId?: string
  accountName?: string | null
  // Só vem preenchido na resposta do upload
  accountResolution?: AccountResolution | null
  // Só no upload de CSV: linhas do arquivo ignoradas por data ou valor inválido
  skippedRows?: number | null
  // Nome no histórico: o do usuário (customName) ou, sem ele, o padrão "Banco Extrato período"
  // montado na tela com o banco que o arquivo informa e o período do extrato (ISO, sem hora relevante)
  bankName?: string | null
  customName?: string | null
  statementStart?: string | null
  statementEnd?: string | null
}

// Lançamento já existente com o qual a linha foi confundida
export interface DuplicateMatchDto {
  transactionId: string
  date: string
  amount: number
  description: string
}

// Compra e estorno do mesmo valor dentro do próprio extrato: um desfaz o outro
export interface ReversalMatchDto {
  // 'Original' = esta linha é a compra estornada; 'Reversal' = esta linha é o estorno
  role: 'Original' | 'Reversal'
  otherId: string
  date: string
  amount: number
  description: string
}

export interface BankImportTransactionDto {
  id: string
  externalId: string
  date: string
  amount: number
  description: string
  type: TransactionType
  hash?: string
  suggestedCategoryId: string | null
  suggestedCategoryName?: string | null
  // Subcategoria aprendida junto com a categoria (só vem quando ela ainda existe e está ativa)
  suggestedSubcategoryId?: string | null
  suggestionSource?: CategorySuggestionSource | null
  isDuplicate: boolean
  isSelected: boolean
  transactionId?: string | null
  duplicateReason?: DuplicateReason | null
  match?: DuplicateMatchDto | null
  transferMatch?: TransferMatchDto | null
  reversal?: ReversalMatchDto | null
  // Identidade do estabelecimento/pessoa na descrição; linhas com a mesma chave são "iguais" (nulo: sem identidade)
  merchantKey?: string | null
  // Pix/transferência com o nome do próprio usuário: a revisão já a marca como transferência
  isSelfTransfer?: boolean
}

// Saldo inicial que a conta teria que ter para fechar com o saldo do extrato:
// saldo final do extrato menos a soma dos lançamentos do arquivo. Só vem na primeira importação de uma
// conta com saldo inicial zero e sem lançamentos anteriores ao primeiro do arquivo.
export interface OpeningBalanceSuggestionDto {
  // Saldo sugerido (saldo final − soma dos lançamentos)
  amount: number
  // Dia anterior ao primeiro lançamento do arquivo (o saldo vale no fim desse dia)
  date: string
  statementBalance: number
  statementDate: string
  transactionsTotal: number
  // Data do saldo inicial que a conta tem hoje (devolvida ao desfazer)
  currentInitialBalanceDate: string | null
}

export interface BankImportPreviewDto {
  importId: string
  fileName: string
  status: BankImportStatus
  totalRecords: number
  duplicates?: number
  autoTransfers?: number
  suggestedTransfers?: number
  accountId?: string | null
  accountName?: string | null
  openingBalance?: OpeningBalanceSuggestionDto | null
  // Lançamentos que a importação já criou: maior que zero = importação já confirmada
  imported?: number
  transactions: BankImportTransactionDto[]
}

export interface ConfirmImportItemDto {
  id:         string
  isSelected: boolean
  categoryId: string
  // Só enviada quando o usuário escolheu uma subcategoria da categoria
  subcategoryId?: string
  type?:      string
  // Só enviado para linhas duplicadas que o usuário decidiu importar mesmo assim
  importAnyway?: boolean
  // Só enviado para linhas com par de transferência: vincular as duas pontas ou ignorar o par
  transferAction?: 'Link' | 'Ignore'
}

export interface ConfirmImportRequestDto {
  transactions: ConfirmImportItemDto[]
}

// Códigos de erro por linha devolvidos pela API quando a confirmação é bloqueada (HTTP 422)
export type ImportRowError = 'MissingCategory' | 'InvalidCategory' | 'InvalidSubcategory' | 'UnknownTransferDirection'


// ── Importação de CSV ─────────────────────────────────────────────────────────

export const CSV_DATE_FORMATS = [
  'dd/MM/yyyy', 'dd/MM/yy', 'dd-MM-yyyy', 'dd.MM.yyyy', 'yyyy-MM-dd', 'MM/dd/yyyy',
] as const

export type CsvDelimiter = ';' | ',' | '\t' | '|'

// Como ler as colunas do arquivo. Os índices começam em 0
export interface CsvMapping {
  delimiter: string
  hasHeader: boolean
  dateColumn: number
  descriptionColumn: number
  // Valor em uma coluna com sinal OU débito/crédito separados
  amountColumn: number | null
  debitColumn: number | null
  creditColumn: number | null
  dateFormat: string
  decimalSeparator: ',' | '.'
  // Faturas de cartão listam compras como positivas
  invertSign: boolean
}

export type CsvRowErrorCode = 'InvalidDate' | 'InvalidAmount' | 'ZeroAmount' | 'MissingColumns'

export interface CsvRowError {
  line: number
  code: CsvRowErrorCode
}

export interface CsvPreviewRow {
  line: number
  date: string
  amount: number
  description: string
  type: TransactionType
}

export interface CsvAnalysis {
  encoding: string
  columns: number
  headers: string[]
  sampleRows: string[][]
  totalRows: number
  mapping: CsvMapping
  validRows: number
  invalidRows: number
  preview: CsvPreviewRow[]
  errors: CsvRowError[]
}
