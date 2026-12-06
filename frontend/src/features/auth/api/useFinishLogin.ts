import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import { useAuthStore } from '@/store/authStore'
import type { AuthResponse } from '../types/auth.types'

// Conclui um login bem-sucedido (com ou sem 2º fator): guarda a sessão, ajusta o idioma e abre o dashboard
export const useFinishLogin = () => {
  const setUser  = useAuthStore(s => s.setUser)
  const navigate = useNavigate()

  return (data: AuthResponse) => {
    setUser(data.user, data.accessToken)
    if (data.user.language) {
      i18n.changeLanguage(data.user.language)
      localStorage.setItem('ff_language', data.user.language)
    }
    toast.success(i18n.t('auth:toast.welcome', { name: data.user.name, lng: data.user.language }))
    navigate('/dashboard')
  }
}
