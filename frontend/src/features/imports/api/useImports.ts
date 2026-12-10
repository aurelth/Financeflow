import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import type {
  BankImportDto,
  BankImportPreviewDto,
  ConfirmImportRequestDto,
  CsvAnalysis,
  CsvMapping,
} from '../types/imports.types'

const API_URL = import.meta.env.VITE_API_URL

function getAuthHeaders() {
  const token = sessionStorage.getItem('accessToken')
  return { Authorization: `Bearer ${token}` }
}

// Importação que o Worker ainda está processando (o status chega como texto ou como número)
const IN_PROGRESS_STATUSES = new Set(['Pending', 'Processing', '1', '2'])

export const IMPORTS_POLL_MS = 3_000
// Importação "em andamento" há mais que isso não vai mais mudar sozinha: a lista para de insistir
const IMPORTS_POLL_WINDOW_MS = 10 * 60_000

/**
 * Enquanto houver importação sendo processada, a lista se atualiza sozinha. Sem isso o usuário precisaria
 * clicar em "Atualizar" para ver o "Pendente" virar "Concluído".
 */
export function importsRefetchInterval(data: BankImportDto[] | undefined, now = Date.now()): number | false {
  const active = data?.some(item =>
    IN_PROGRESS_STATUSES.has(String(item.status)) &&
    now - new Date(`${item.createdAt}Z`).getTime() < IMPORTS_POLL_WINDOW_MS)

  return active ? IMPORTS_POLL_MS : false
}

// GET /api/imports
export function useImports() {
  return useQuery<BankImportDto[]>({
    queryKey: ['imports'],
    queryFn: async () => {
      const { data } = await axios.get(`${API_URL}/api/imports`, {
        headers: getAuthHeaders(),
      })
      return data
    },
    refetchInterval: query => importsRefetchInterval(query.state.data),
  })
}

export interface RenameImportVariables {
  id: string
  // Em branco volta ao nome padrão (banco + período do extrato)
  name: string
}

// PUT /api/imports/{id}/name
export function useRenameImport() {
  const queryClient = useQueryClient()
  return useMutation<BankImportDto, Error, RenameImportVariables>({
    mutationFn: async ({ id, name }) => {
      const { data } = await axios.put(
        `${API_URL}/api/imports/${id}/name`,
        { name },
        { headers: getAuthHeaders() }
      )
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['imports'] })
    },
  })
}

// GET /api/imports/{id}/preview
export function useImportPreview(id: string | null) {
  return useQuery<BankImportPreviewDto>({
    queryKey: ['imports', 'preview', id],
    queryFn: async () => {
      const { data } = await axios.get(`${API_URL}/api/imports/${id}/preview`, {
        headers: getAuthHeaders(),
      })
      return data
    },
    enabled: !!id,
    // O Worker processa o arquivo (detecção de duplicatas) logo após o upload
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'Pending' || status === 'Processing' ? 2000 : false
    },
  })
}

// PUT /api/imports/{id}/account — troca a conta e refaz a detecção de duplicatas
export function useChangeImportAccount(id: string) {
  const queryClient = useQueryClient()
  return useMutation<BankImportDto, Error, string>({
    mutationFn: async (accountId) => {
      const { data } = await axios.put(
        `${API_URL}/api/imports/${id}/account`,
        { accountId },
        { headers: getAuthHeaders() }
      )
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['imports'] })
      // A conta pode ter passado a reconhecer o arquivo (chave do banco aprendida)
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
    },
  })
}

export interface UploadOFXVariables {
  file: File
  accountId?: string
  // Texto colado na tela: o back-end ignora a identificação de conta do OFX (não é confiável)
  pasted?: boolean
}

// POST /api/imports/ofx
export function useUploadOFX() {
  const queryClient = useQueryClient()
  return useMutation<BankImportDto, Error, UploadOFXVariables>({
    mutationFn: async ({ file, accountId, pasted }) => {
      const formData = new FormData()
      formData.append('file', file)
      // Sem accountId o back-end reconhece a conta pelo OFX ou usa a conta principal
      if (accountId) formData.append('accountId', accountId)
      if (pasted) formData.append('pasted', 'true')
      const { data } = await axios.post(`${API_URL}/api/imports/ofx`, formData, {
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'multipart/form-data',
        },
      })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['imports'] })
      // O backend pode ter vinculado a chave do banco à conta escolhida
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
    },
  })
}

function csvForm(file: File, mapping: CsvMapping | null) {
  const formData = new FormData()
  formData.append('file', file)
  if (mapping) formData.append('mapping', JSON.stringify(mapping))
  return formData
}

// POST /api/imports/csv/analyze — lê o CSV e mostra o que o mapeamento produz (não grava nada).
// Sem mapeamento o back-end sugere um. Mantém a análise anterior na tela enquanto a nova carrega.
export function useCsvAnalysis(file: File | null, mapping: CsvMapping | null) {
  return useQuery<CsvAnalysis>({
    queryKey: ['csv-analysis', file?.name, file?.size, file?.lastModified, mapping],
    queryFn: async () => {
      const { data } = await axios.post(
        `${API_URL}/api/imports/csv/analyze`,
        csvForm(file!, mapping),
        { headers: { ...getAuthHeaders(), 'Content-Type': 'multipart/form-data' } }
      )
      return data
    },
    enabled: !!file,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    gcTime: 60_000,
    retry: false,
  })
}

export interface UploadCsvVariables {
  file: File
  mapping: CsvMapping
  accountId?: string
}

// POST /api/imports/csv — cria a importação; daí em diante é o mesmo fluxo do OFX (preview → confirmar)
export function useUploadCsv() {
  const queryClient = useQueryClient()
  return useMutation<BankImportDto, Error, UploadCsvVariables>({
    mutationFn: async ({ file, mapping, accountId }) => {
      const formData = csvForm(file, mapping)
      if (accountId) formData.append('accountId', accountId)
      const { data } = await axios.post(`${API_URL}/api/imports/csv`, formData, {
        headers: { ...getAuthHeaders(), 'Content-Type': 'multipart/form-data' },
      })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['imports'] })
    },
  })
}

// POST /api/imports/{id}/confirm
export function useConfirmImport(id: string) {
  const queryClient = useQueryClient()
  return useMutation<BankImportDto, Error, ConfirmImportRequestDto>({
    mutationFn: async (body) => {
      const { data } = await axios.post(
        `${API_URL}/api/imports/${id}/confirm`,
        body,
        { headers: getAuthHeaders() }
      )
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['imports'] })
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      // A confirmação ensina regras de categorização ao backend
      queryClient.invalidateQueries({ queryKey: ['category-rules'] })
    },
  })
}

export function useDeleteImport() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: async (id: string) => {
      await axios.delete(`${API_URL}/api/imports/${id}`, {
        headers: getAuthHeaders(),
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['imports'] })
      // Excluir uma importação concluída leva os lançamentos criados junto: saldo, telas e pendências mudam
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['budgets'] })
      queryClient.invalidateQueries({ queryKey: ['transfers'] })
    },
  })
}