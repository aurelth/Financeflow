import axios from 'axios'
import i18n from './i18n'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true, // envia httpOnly cookie do refresh token
  headers: { 'Content-Type': 'application/json' },
})

// Request interceptor — injeta Access Token e o idioma do app
api.interceptors.request.use(config => {
  const token = sessionStorage.getItem('accessToken')
  if (token) config.headers.Authorization = `Bearer ${token}`

  // A API escolhe o idioma das mensagens de erro (erro interno, sessão expirada, validação) por este cabeçalho.
  // Sem ele valeria o idioma do navegador, e quem usa o app em português com o navegador em inglês via o erro em inglês.
  if (/^[a-z]{2}-[A-Z]{2}$/.test(i18n.language ?? '')) config.headers['Accept-Language'] = i18n.language
  return config
})

// Response interceptor — renova token expirado
api.interceptors.response.use(
  res => res,
  async err => {
    const original = err.config

    if (err.response?.status === 401 && !original._retry) {
      original._retry = true

      try {
        const { data } = await axios.post(
          `${import.meta.env.VITE_API_URL}/api/auth/refresh`,
          { accessToken: sessionStorage.getItem('accessToken') },
          { withCredentials: true }
        )
        sessionStorage.setItem('accessToken', data.accessToken)
        original.headers.Authorization = `Bearer ${data.accessToken}`
        return api(original)
      } catch {
        sessionStorage.removeItem('accessToken')
        window.location.href = '/login'
      }
    }

    return Promise.reject(err)
  }
)

export default api