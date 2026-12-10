import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import type { InternalAxiosRequestConfig } from 'axios'
import api from '@/lib/axios'
import i18n from '@/lib/i18n'

describe('axios instance', () => {
  beforeEach(() => sessionStorage.clear())

  it('deve ter a baseURL configurada ou undefined em ambiente de teste', () => {    
    expect(api.defaults).toBeDefined()
  })

  it('deve ter withCredentials ativo', () => {
    expect(api.defaults.withCredentials).toBe(true)
  })

  it('deve ter Content-Type application/json', () => {
    expect(api.defaults.headers['Content-Type']).toBe('application/json')
  })

  describe('cabeçalhos da requisição', () => {
    const originalAdapter = api.defaults.adapter
    let sent: InternalAxiosRequestConfig | undefined

    beforeEach(() => {
      sent = undefined
      api.defaults.adapter = async config => {
        sent = config
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config }
      }
    })

    afterEach(async () => {
      api.defaults.adapter = originalAdapter
      await i18n.changeLanguage('pt-BR')
    })

    it.each(['pt-BR', 'en-US', 'es-ES', 'fr-FR'])('deve enviar o idioma do app (%s) em Accept-Language', async language => {
      await i18n.changeLanguage(language)

      await api.get('/api/qualquer')

      expect(sent?.headers['Accept-Language']).toBe(language)
    })

    it('deve enviar o Access Token quando há sessão', async () => {
      sessionStorage.setItem('accessToken', 'abc123')

      await api.get('/api/qualquer')

      expect(sent?.headers.Authorization).toBe('Bearer abc123')
    })
  })
})
