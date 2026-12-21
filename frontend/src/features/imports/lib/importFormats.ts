/**
 * Liga e desliga a importação por CSV na tela de importar.
 *
 * Escondida desde 20/12/2026 (pedido do Aurel: o CSV não está viável por enquanto). Só a interface esconde:
 * o back-end, o `CsvImport` e o `CsvStatementParser` continuam como estão. Para trazer o CSV de volta,
 * troque para `true`: a aba CSV volta e o texto colado em CSV deixa de ser recusado.
 */
export const CSV_IMPORT_ENABLED = false
