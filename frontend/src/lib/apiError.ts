// Extrai a mensagem de erro de uma resposta da API (Axios) sem depender de `any`.
// Prioridade: texto puro (validações do controller) > erros de validação (todos juntos) > message > fallback amigável.
// `title` (ProblemDetails) fica de fora de propósito: é texto técnico em inglês.
// Erro do servidor (5xx) também vai para o fallback: a mensagem dele é genérica e o fallback diz o que o usuário
// estava fazendo ("Erro ao enviar o arquivo"). Corpo em HTML (página de erro do proxy, ex.: 413 do Nginx) idem.
interface ApiErrorBody {
  errors?:  Record<string, string[] | string>
  message?: string
}

interface ApiErrorResponse {
  status?: number
  data?:   ApiErrorBody | string
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  const response = (err as { response?: ApiErrorResponse } | null | undefined)?.response
  const data = response?.data

  if (typeof response?.status === 'number' && response.status >= 500) return fallback

  // O controller devolve algumas recusas como texto puro (ex.: "Apenas arquivos .ofx são suportados.")
  if (typeof data === 'string') {
    const text = data.trim()
    return text.length > 0 && !text.startsWith('<') ? text : fallback
  }

  if (data?.errors && Object.keys(data.errors).length > 0)
    return Object.values(data.errors).flat().join(' ')

  return data?.message ?? fallback
}
