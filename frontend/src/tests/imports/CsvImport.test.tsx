import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import CsvImport from '@/features/imports/components/CsvImport'
import type { BankImportDto, CsvAnalysis, CsvMapping } from '@/features/imports/types/imports.types'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}))

vi.mock('@/hooks/useLocale', () => ({
  useLocale: () => ({
    formatCurrency: (value: number) => `R$ ${value.toFixed(2).replace('.', ',')}`,
    formatDate: (value: string) => value.slice(0, 10),
  }),
}))

const mockAnalysis = vi.fn()
const mockUpload = vi.fn()
let mockUploading = false

vi.mock('@/features/imports/api/useImports', () => ({
  useCsvAnalysis: (file: File | null, mapping: CsvMapping | null) => mockAnalysis(file, mapping),
  useUploadCsv: () => ({ mutate: mockUpload, isPending: mockUploading }),
}))

const mapping: CsvMapping = {
  delimiter: ';',
  hasHeader: true,
  dateColumn: 0,
  descriptionColumn: 1,
  amountColumn: 2,
  debitColumn: null,
  creditColumn: null,
  dateFormat: 'dd/MM/yyyy',
  decimalSeparator: ',',
  invertSign: false,
}

const analysis: CsvAnalysis = {
  encoding: 'UTF-8',
  columns: 3,
  headers: ['Data', 'Descrição', 'Valor'],
  sampleRows: [
    ['01/10/2026', 'IFOOD RESTAURANTE', '-150,00'],
    ['05/10/2026', 'SALARIO', '5.000,00'],
  ],
  totalRows: 2,
  mapping,
  validRows: 2,
  invalidRows: 0,
  preview: [
    { line: 2, date: '2026-10-01T12:00:00', amount: -150, description: 'IFOOD RESTAURANTE', type: 'Expense' },
    { line: 3, date: '2026-10-05T12:00:00', amount: 5000, description: 'SALARIO', type: 'Income' },
  ],
  errors: [],
}

const created: BankImportDto = {
  id: 'imp-9',
  fileName: 'extrato.csv',
  status: 'Pending',
  totalRecords: 2,
  imported: 0,
  duplicates: 0,
  errors: 0,
  errorMessage: null,
  createdAt: '2026-12-09T10:00:00',
}

const analysisResult = (overrides: { data?: CsvAnalysis; error?: unknown } = {}) => ({
  data: overrides.data,
  error: overrides.error ?? null,
  isFetching: false,
  isPlaceholderData: false,
})

const csvFile = () => new File(['Data;Descrição;Valor\n01/10/2026;IFOOD;-150,00'], 'extrato.csv', { type: 'text/csv' })

// A análise só existe depois que há arquivo, como no hook de verdade
function analysisFor(data: CsvAnalysis | undefined, error?: unknown) {
  mockAnalysis.mockImplementation((file: File | null) =>
    file ? analysisResult({ data, error }) : analysisResult())
}

describe('CsvImport', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUploading = false
    analysisFor(analysis)
  })

  describe('escolha do arquivo', () => {
    it('deve mostrar a área para escolher o arquivo quando ainda não há um', () => {
      render(<CsvImport onImported={vi.fn()} />)

      expect(screen.getByText('Arraste o arquivo CSV aqui')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Importar' })).not.toBeInTheDocument()
    })

    it('deve analisar o arquivo escolhido e mostrar o que será importado', async () => {
      const user = userEvent.setup()
      render(<CsvImport onImported={vi.fn()} />)

      await user.upload(document.getElementById('csv-input') as HTMLInputElement, csvFile())

      expect(await screen.findByText('extrato.csv')).toBeInTheDocument()
      expect(screen.getByText(/UTF-8/)).toBeInTheDocument()
      expect(screen.getByText('Lançamentos prontos: 2')).toBeInTheDocument()
      expect(screen.getAllByText('IFOOD RESTAURANTE').length).toBeGreaterThan(0)
      expect(screen.getByText('− R$ 150,00')).toBeInTheDocument()
      expect(screen.getByText('+ R$ 5000,00')).toBeInTheDocument()
    })

    it('deve já abrir com o arquivo que veio do texto colado', () => {
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      expect(screen.queryByText('Arraste o arquivo CSV aqui')).not.toBeInTheDocument()
      expect(screen.getByText('extrato.csv')).toBeInTheDocument()
    })

    it('deve recusar arquivo que não é CSV sem analisá-lo', async () => {
      const user = userEvent.setup({ applyAccept: false })
      render(<CsvImport onImported={vi.fn()} />)

      await user.upload(
        document.getElementById('csv-input') as HTMLInputElement,
        new File(['%PDF'], 'extrato.pdf', { type: 'application/pdf' }))

      expect(screen.getByText('Apenas arquivos .csv são suportados.')).toBeInTheDocument()
      expect(screen.getByText('Arraste o arquivo CSV aqui')).toBeInTheDocument()
    })

    it('deve recusar arquivo maior que 5 MB', async () => {
      const user = userEvent.setup()
      render(<CsvImport onImported={vi.fn()} />)
      const big = csvFile()
      Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 })

      await user.upload(document.getElementById('csv-input') as HTMLInputElement, big)

      expect(screen.getByText('O arquivo é maior que 5 MB.')).toBeInTheDocument()
    })

    it('deve voltar para a escolha do arquivo ao trocar o arquivo', async () => {
      const user = userEvent.setup()
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      await user.click(screen.getByRole('button', { name: 'Trocar arquivo' }))

      expect(screen.getByText('Arraste o arquivo CSV aqui')).toBeInTheDocument()
    })
  })

  describe('leitura do arquivo', () => {
    it('deve avisar que está lendo enquanto a análise não chega', () => {
      analysisFor(undefined)
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      expect(screen.getByText('Lendo o arquivo...')).toBeInTheDocument()
    })

    it('deve mostrar o motivo que a API deu quando não consegue ler o arquivo', () => {
      analysisFor(undefined, {
        response: { status: 422, data: { message: 'O arquivo CSV está vazio.' } },
      })
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      expect(screen.getByRole('alert')).toHaveTextContent('O arquivo CSV está vazio.')
    })

    it('deve mostrar o aviso em português quando o servidor falha', () => {
      analysisFor(undefined, {
        response: { status: 500, data: { message: 'An internal error occurred. Please try again.' } },
      })
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível ler o arquivo.')
    })

    it('deve listar as linhas ignoradas e o motivo', () => {
      analysisFor({
        ...analysis,
        invalidRows: 2,
        errors: [{ line: 4, code: 'InvalidDate' }, { line: 5, code: 'InvalidAmount' }],
      })
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      expect(screen.getByText('Linhas ignoradas: 2')).toBeInTheDocument()
      expect(screen.getByText('Linha 4: data inválida', { exact: false })).toBeInTheDocument()
      expect(screen.getByText('Linha 5: valor inválido', { exact: false })).toBeInTheDocument()
    })

    it('deve bloquear a importação quando nenhuma linha é válida', () => {
      analysisFor({ ...analysis, validRows: 0, invalidRows: 2, preview: [] })
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      expect(screen.getByRole('status')).toHaveTextContent('Nenhuma linha válida com este mapeamento')
      expect(screen.getByRole('button', { name: 'Importar' })).toBeDisabled()
    })
  })

  describe('envio', () => {
    it('deve enviar o arquivo com o mapeamento e a conta escolhida', async () => {
      const user = userEvent.setup()
      const file = csvFile()
      render(<CsvImport onImported={vi.fn()} initialFile={file} accountId="acc-2" />)

      await user.click(screen.getByRole('button', { name: 'Importar' }))

      expect(mockUpload).toHaveBeenCalledTimes(1)
      expect(mockUpload.mock.calls[0][0]).toEqual({ file, mapping, accountId: 'acc-2' })
    })

    it('deve enviar sem conta quando nenhuma foi escolhida (vale a principal)', async () => {
      const user = userEvent.setup()
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} accountId="" />)

      await user.click(screen.getByRole('button', { name: 'Importar' }))

      expect(mockUpload.mock.calls[0][0].accountId).toBeUndefined()
    })

    it('deve avisar e abrir o preview quando a importação é criada', async () => {
      const user = userEvent.setup()
      const onImported = vi.fn()
      mockUpload.mockImplementation((_vars, options) => options.onSuccess(created))
      render(<CsvImport onImported={onImported} initialFile={csvFile()} />)

      await user.click(screen.getByRole('button', { name: 'Importar' }))

      expect(toast.success).toHaveBeenCalledWith('Arquivo importado! Confira o preview.')
      expect(toast.warning).not.toHaveBeenCalled()
      expect(onImported).toHaveBeenCalledWith(created)
    })

    it('deve avisar quantas linhas do arquivo foram ignoradas', async () => {
      const user = userEvent.setup()
      mockUpload.mockImplementation((_vars, options) => options.onSuccess({ ...created, skippedRows: 3 }))
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      await user.click(screen.getByRole('button', { name: 'Importar' }))

      expect(toast.warning).toHaveBeenCalledWith('3 linhas do arquivo foram ignoradas.')
    })

    it('deve mostrar o motivo que a API deu quando a importação é recusada', async () => {
      const user = userEvent.setup()
      const onImported = vi.fn()
      const message = 'O mapeamento das colunas não corresponde a este arquivo. Refaça a análise.'
      mockUpload.mockImplementation((_vars, options) =>
        options.onError({ response: { status: 422, data: { message } } }))
      render(<CsvImport onImported={onImported} initialFile={csvFile()} />)

      await user.click(screen.getByRole('button', { name: 'Importar' }))

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message))
      expect(onImported).not.toHaveBeenCalled()
    })

    it('deve mostrar o aviso em português no erro do servidor, não a mensagem em inglês', async () => {
      const user = userEvent.setup()
      mockUpload.mockImplementation((_vars, options) =>
        options.onError({
          response: { status: 500, data: { message: 'An internal error occurred. Please try again.' } },
        }))
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      await user.click(screen.getByRole('button', { name: 'Importar' }))

      expect(toast.error).toHaveBeenCalledWith('Erro ao importar o CSV.')
    })

    it('deve mostrar o texto puro devolvido pelo controller', async () => {
      const user = userEvent.setup()
      mockUpload.mockImplementation((_vars, options) =>
        options.onError({ response: { status: 422, data: 'Mapeamento de colunas inválido.' } }))
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      await user.click(screen.getByRole('button', { name: 'Importar' }))

      expect(toast.error).toHaveBeenCalledWith('Mapeamento de colunas inválido.')
    })

    it('deve bloquear o botão enquanto envia', () => {
      mockUploading = true
      render(<CsvImport onImported={vi.fn()} initialFile={csvFile()} />)

      expect(screen.getByRole('button', { name: 'Importando...' })).toBeDisabled()
    })
  })
})
