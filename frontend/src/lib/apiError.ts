// Extrai a mensagem de erro de uma resposta da API (Axios) sem depender de `any`.
// Prioridade: texto puro (validações do controller) > erros de validação (todos juntos) > message > fallback amigável.
// `title` (ProblemDetails) fica de fora de propósito: é texto técnico em inglês.
interface ApiErrorBody {
  errors?:  Record<string, string[] | string>
  message?: string
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: ApiErrorBody | string } } | null | undefined)?.response?.data

  // O controller devolve algumas recusas como texto puro (ex.: "Apenas ficheiros .ofx são suportados.")
  if (typeof data === 'string') return data.trim().length > 0 ? data : fallback

  if (data?.errors && Object.keys(data.errors).length > 0)
    return Object.values(data.errors).flat().join(' ')

  return data?.message ?? fallback
}
