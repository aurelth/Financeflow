import type { ReactNode } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axios from 'axios'
import { useRenameImport } from '@/features/imports/api/useImports'

vi.mock('axios', () => ({
  default: { delete: vi.fn(), get: vi.fn(), post: vi.fn(), put: vi.fn() },
}))

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )

  return { invalidate, ...renderHook(() => useRenameImport(), { wrapper }) }
}

describe('useRenameImport', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.setItem('accessToken', 'token-123')
  })

  it('deve chamar PUT /api/imports/{id}/name com o nome e o token', async () => {
    vi.mocked(axios.put).mockResolvedValue({ data: { id: 'imp-1', customName: 'Nubank - outubro' } })
    const { result } = setup()

    result.current.mutate({ id: 'imp-1', name: 'Nubank - outubro' })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(axios.put).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/imports\/imp-1\/name$/),
      { name: 'Nubank - outubro' },
      { headers: { Authorization: 'Bearer token-123' } },
    )
  })

  it('deve enviar o nome em branco para voltar ao padrão', async () => {
    vi.mocked(axios.put).mockResolvedValue({ data: { id: 'imp-1', customName: null } })
    const { result } = setup()

    result.current.mutate({ id: 'imp-1', name: '' })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(vi.mocked(axios.put).mock.calls[0][1]).toEqual({ name: '' })
  })

  it('deve atualizar o histórico de importações ao renomear', async () => {
    vi.mocked(axios.put).mockResolvedValue({ data: { id: 'imp-1' } })
    const { result, invalidate } = setup()

    result.current.mutate({ id: 'imp-1', name: 'Outubro' })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['imports'] })
  })

  it('não deve atualizar nada quando o back-end recusa o nome', async () => {
    vi.mocked(axios.put).mockRejectedValue(new Error('422'))
    const { result, invalidate } = setup()

    result.current.mutate({ id: 'imp-1', name: 'x'.repeat(200) })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(invalidate).not.toHaveBeenCalled()
  })
})
