import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'

// Quem deixa o app aberto por dias (comum no celular instalado) também precisa receber as versões novas
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000

const UPDATE_TOAST_ID  = 'pwa-update'
const OFFLINE_TOAST_ID = 'pwa-offline'
const ONLINE_TOAST_ID  = 'pwa-online'

// Não desenha nada na tela: registra o service worker, avisa quando há versão nova
// (a atualização só acontece quando a pessoa toca em "Atualizar", para não perder o que está preenchendo)
// e avisa quando a conexão cai ou volta
export default function PwaPrompt() {
  const { t } = useTranslation('common')

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      setInterval(() => {
        if (navigator.onLine) void registration.update()
      }, UPDATE_CHECK_INTERVAL_MS)
    },
  })

  useEffect(() => {
    if (!needRefresh) return
    toast(t('pwa.updateAvailable'), {
      id: UPDATE_TOAST_ID,
      duration: Infinity,
      action: {
        label: t('pwa.update'),
        onClick: () => { void updateServiceWorker(true) },
      },
    })
  }, [needRefresh, t, updateServiceWorker])

  useEffect(() => {
    const showOffline = () => {
      toast.dismiss(ONLINE_TOAST_ID)
      toast.warning(t('pwa.offline'), { id: OFFLINE_TOAST_ID, duration: Infinity })
    }
    const showOnline = () => {
      toast.dismiss(OFFLINE_TOAST_ID)
      toast.success(t('pwa.online'), { id: ONLINE_TOAST_ID })
    }

    if (!navigator.onLine) showOffline()
    window.addEventListener('offline', showOffline)
    window.addEventListener('online', showOnline)
    return () => {
      window.removeEventListener('offline', showOffline)
      window.removeEventListener('online', showOnline)
    }
  }, [t])

  return null
}
