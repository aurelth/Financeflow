import type { ReactNode } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axios from 'axios'
import { useDeleteImport } from '@/features/imports/api/useImports'

vi.mock('axios', () => ({
  default: { delete: vi.fn(), get: vi.fn(), post: vi.fn(), put: vi.fn() },
}))

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )

  return { invalidate, ...renderHook(() => useDeleteImport(), { wrapper }) }
}

const invalidatedKeys = (invalidate: { mock: { calls: unknown[][] } }) =>
  invalidate.mock.calls.map(([filters]) => (filters as { queryKey: string[] }).queryKey[0])

describe('useDeleteImport', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.setItem('accessToken', 'token-123')
  })

  it('deve chamar DELETE /api/imports/{id} com o token', async () => {
    vi.mocked(axios.delete).mockResolvedValue({ status: 204 })
    const { result } = setup()

    result.current.mutate('imp-1')

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(axios.delete).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/imports\/imp-1$/),
      { headers: { Authorization: 'Bearer token-123' } },
    )
  })

  it('deve atualizar importações, saldos, lançamentos, dashboard, orçamentos e transferências pendentes', async () => {
    vi.mocked(axios.delete).mockResolvedValue({ status: 204 })
    const { result, invalidate } = setup()

    result.current.mutate('imp-1')

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(invalidatedKeys(invalidate)).toEqual(
      expect.arrayContaining(['imports', 'accounts', 'transactions', 'dashboard', 'budgets', 'transfers']),
    )
  })

  it('não deve atualizar nada quando a exclusão falha', async () => {
    vi.mocked(axios.delete).mockRejectedValue(new Error('falhou'))
    const { result, invalidate } = setup()

    result.current.mutate('imp-1')

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(invalidate).not.toHaveBeenCalled()
  })
})
