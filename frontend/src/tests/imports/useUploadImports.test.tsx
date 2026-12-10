import type { ReactNode } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axios from 'axios'
import { useCsvAnalysis, useUploadCsv, useUploadOFX } from '@/features/imports/api/useImports'
import type { CsvMapping } from '@/features/imports/types/imports.types'

vi.mock('axios', () => ({
  default: { delete: vi.fn(), get: vi.fn(), post: vi.fn(), put: vi.fn() },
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

function wrapperFor(queryClient: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

const newClient = () => new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
const sentForm = (call = 0) => vi.mocked(axios.post).mock.calls[call][1] as FormData
const ofxFile = () => new File(['OFXHEADER:100'], 'PagBank.ofx', { type: 'application/octet-stream' })
const csvFile = () => new File(['Data;Valor'], 'extrato.csv', { type: 'text/csv' })

describe('envio de extratos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.setItem('accessToken', 'token-123')
  })

  describe('useUploadOFX', () => {
    it('deve enviar só o arquivo quando nenhuma conta é escolhida', async () => {
      vi.mocked(axios.post).mockResolvedValue({ data: { id: 'imp-1' } })
      const { result } = renderHook(() => useUploadOFX(), { wrapper: wrapperFor(newClient()) })
      const file = ofxFile()

      result.current.mutate({ file })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/imports\/ofx$/),
        expect.any(FormData),
        { headers: { Authorization: 'Bearer token-123', 'Content-Type': 'multipart/form-data' } },
      )
      expect(sentForm().get('file')).toBe(file)
      expect(sentForm().has('accountId')).toBe(false)
      expect(sentForm().has('pasted')).toBe(false)
    })

    it('deve enviar a conta escolhida e a marca de texto colado', async () => {
      vi.mocked(axios.post).mockResolvedValue({ data: { id: 'imp-1' } })
      const { result } = renderHook(() => useUploadOFX(), { wrapper: wrapperFor(newClient()) })

      result.current.mutate({ file: ofxFile(), accountId: 'acc-9', pasted: true })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(sentForm().get('accountId')).toBe('acc-9')
      expect(sentForm().get('pasted')).toBe('true')
    })

    it('deve entregar o erro da API, com a resposta, para a tela mostrar o motivo', async () => {
      const apiError = { response: { status: 500, data: { message: 'An internal error occurred.' } } }
      vi.mocked(axios.post).mockRejectedValue(apiError)
      const { result } = renderHook(() => useUploadOFX(), { wrapper: wrapperFor(newClient()) })

      result.current.mutate({ file: ofxFile(), accountId: 'acc-9' })

      await waitFor(() => expect(result.current.isError).toBe(true))
      expect(result.current.error).toBe(apiError)
    })

    it('deve atualizar a lista de importações e as contas depois de enviar', async () => {
      vi.mocked(axios.post).mockResolvedValue({ data: { id: 'imp-1' } })
      const queryClient = newClient()
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
      const { result } = renderHook(() => useUploadOFX(), { wrapper: wrapperFor(queryClient) })

      result.current.mutate({ file: ofxFile() })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['imports'] })
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['accounts'] })
    })
  })

  describe('useCsvAnalysis', () => {
    it('deve enviar o arquivo para análise, sem mapeamento na primeira leitura', async () => {
      vi.mocked(axios.post).mockResolvedValue({ data: { columns: 3 } })
      const file = csvFile()
      const { result } = renderHook(() => useCsvAnalysis(file, null), { wrapper: wrapperFor(newClient()) })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/imports\/csv\/analyze$/),
        expect.any(FormData),
        { headers: { Authorization: 'Bearer token-123', 'Content-Type': 'multipart/form-data' } },
      )
      expect(sentForm().get('file')).toBe(file)
      expect(sentForm().has('mapping')).toBe(false)
    })

    it('deve enviar o mapeamento em JSON quando o usuário ajusta as colunas', async () => {
      vi.mocked(axios.post).mockResolvedValue({ data: { columns: 3 } })
      const { result } = renderHook(() => useCsvAnalysis(csvFile(), mapping), { wrapper: wrapperFor(newClient()) })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(JSON.parse(sentForm().get('mapping') as string)).toEqual(mapping)
    })

    it('não deve chamar a API enquanto não há arquivo', () => {
      renderHook(() => useCsvAnalysis(null, null), { wrapper: wrapperFor(newClient()) })

      expect(axios.post).not.toHaveBeenCalled()
    })
  })

  describe('useUploadCsv', () => {
    it('deve enviar o arquivo, o mapeamento e a conta escolhida', async () => {
      vi.mocked(axios.post).mockResolvedValue({ data: { id: 'imp-2' } })
      const { result } = renderHook(() => useUploadCsv(), { wrapper: wrapperFor(newClient()) })
      const file = csvFile()

      result.current.mutate({ file, mapping, accountId: 'acc-9' })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/imports\/csv$/),
        expect.any(FormData),
        { headers: { Authorization: 'Bearer token-123', 'Content-Type': 'multipart/form-data' } },
      )
      expect(sentForm().get('file')).toBe(file)
      expect(JSON.parse(sentForm().get('mapping') as string)).toEqual(mapping)
      expect(sentForm().get('accountId')).toBe('acc-9')
    })

    it('deve enviar sem conta quando nenhuma é escolhida', async () => {
      vi.mocked(axios.post).mockResolvedValue({ data: { id: 'imp-2' } })
      const { result } = renderHook(() => useUploadCsv(), { wrapper: wrapperFor(newClient()) })

      result.current.mutate({ file: csvFile(), mapping })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(sentForm().has('accountId')).toBe(false)
    })

    it('deve atualizar a lista de importações depois de enviar', async () => {
      vi.mocked(axios.post).mockResolvedValue({ data: { id: 'imp-2' } })
      const queryClient = newClient()
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
      const { result } = renderHook(() => useUploadCsv(), { wrapper: wrapperFor(queryClient) })

      result.current.mutate({ file: csvFile(), mapping })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['imports'] })
    })
  })
})
