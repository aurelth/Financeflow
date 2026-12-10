import { describe, it, expect } from 'vitest'
import { getApiErrorMessage } from '@/lib/apiError'

const FALLBACK = 'Erro genérico. Tente novamente.'
const axiosError = (data: unknown, status?: number) => ({ response: { data, status } })

describe('getApiErrorMessage', () => {
  it('deve juntar todos os erros de validação em uma mensagem', () => {
    const err = axiosError({ errors: { Name: ['Nome obrigatório.'], Email: ['E-mail inválido.', 'E-mail já usado.'] } })

    expect(getApiErrorMessage(err, FALLBACK)).toBe('Nome obrigatório. E-mail inválido. E-mail já usado.')
  })

  it('deve priorizar os erros de validação sobre a message', () => {
    const err = axiosError({ errors: { Name: ['Nome obrigatório.'] }, message: 'Falha de validação' })

    expect(getApiErrorMessage(err, FALLBACK)).toBe('Nome obrigatório.')
  })

  it('deve usar a message quando não há erros de validação', () => {
    expect(getApiErrorMessage(axiosError({ message: 'Conta já existe.' }), FALLBACK)).toBe('Conta já existe.')
  })

  it('deve ignorar um objeto errors vazio', () => {
    expect(getApiErrorMessage(axiosError({ errors: {}, message: 'Sem detalhes' }), FALLBACK)).toBe('Sem detalhes')
  })

  it('deve usar o fallback quando a resposta não traz mensagem', () => {
    expect(getApiErrorMessage(axiosError({}), FALLBACK)).toBe(FALLBACK)
  })

  it('deve usar o texto puro devolvido pelo controller', () => {
    expect(getApiErrorMessage(axiosError('Apenas arquivos .ofx são suportados.', 422), FALLBACK))
      .toBe('Apenas arquivos .ofx são suportados.')
  })

  it('deve usar o fallback no erro do servidor, mesmo com a mensagem genérica em inglês', () => {
    const err = axiosError({ status: 500, message: 'An internal error occurred. Please try again.' }, 500)

    expect(getApiErrorMessage(err, FALLBACK)).toBe(FALLBACK)
  })

  it.each([500, 502, 503, 504])('deve usar o fallback no status %i', status => {
    expect(getApiErrorMessage(axiosError('Bad Gateway', status), FALLBACK)).toBe(FALLBACK)
  })

  it('deve manter a mensagem da API nos erros do cliente (4xx)', () => {
    expect(getApiErrorMessage(axiosError({ message: 'Conta arquivada.' }, 422), FALLBACK)).toBe('Conta arquivada.')
    expect(getApiErrorMessage(axiosError({ message: 'Não encontrado.' }, 404), FALLBACK)).toBe('Não encontrado.')
  })

  it('deve usar o fallback quando o corpo é uma página HTML (ex.: 413 do proxy)', () => {
    const html = '<html><head><title>413 Request Entity Too Large</title></head><body>...</body></html>'

    expect(getApiErrorMessage(axiosError(html, 413), FALLBACK)).toBe(FALLBACK)
  })

  it('deve usar o fallback quando o texto puro vem em branco', () => {
    expect(getApiErrorMessage(axiosError('   '), FALLBACK)).toBe(FALLBACK)
    expect(getApiErrorMessage(axiosError(''), FALLBACK)).toBe(FALLBACK)
  })

  it('não deve expor o title técnico do ProblemDetails', () => {
    const err = axiosError({ title: 'An error occurred while processing your request.' })

    expect(getApiErrorMessage(err, FALLBACK)).toBe(FALLBACK)
  })

  it.each([
    ['erro de rede sem response', new Error('Network Error')],
    ['null', null],
    ['undefined', undefined],
    ['string', 'falhou'],
  ])('deve usar o fallback para %s', (_label, err) => {
    expect(getApiErrorMessage(err, FALLBACK)).toBe(FALLBACK)
  })
})
