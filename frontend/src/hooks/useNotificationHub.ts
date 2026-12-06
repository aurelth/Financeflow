import { useEffect } from 'react'
import * as signalR from '@microsoft/signalr'
import { toast } from 'sonner'
import { useNotificationStore } from '@/store/notificationStore'
import type { Notification } from '@/features/notifications/types/notification.types'

export function useNotificationHub() {
  const addNotification = useNotificationStore(s => s.addNotification)

  useEffect(() => {
    const token = sessionStorage.getItem('accessToken')
    if (!token) return

    // O endereço da API vem do ambiente (dev: localhost; produção: o domínio do app)
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${import.meta.env.VITE_API_URL}/hubs/notifications`, {
        transport:   signalR.HttpTransportType.LongPolling,
        // Lido a cada requisição: o token renovado pelo refresh vale também para o hub
        accessTokenFactory: () => sessionStorage.getItem('accessToken') ?? '',
      })
      .withAutomaticReconnect()
      .build()

    connection.on('ReceiveNotification', (data: { type: string; message: string }) => {
      const notification: Notification = {
        id:        crypto.randomUUID(),
        type:      data.type,
        message:   data.message,
        isRead:    false,
        referenceId: null,
        createdAt: new Date().toISOString(),
      }

      addNotification(notification)

      // Toast diferenciado por tipo
      if (data.type === 'BudgetCritical') {
        toast.error(data.message, { duration: 6000 })
      } else {
        toast.warning(data.message, { duration: 5000 })
      }
    })

    connection
      .start()
      .catch(err =>
        console.error('Erro ao conectar ao NotificationHub:', err)
      )

    return () => {
      connection.stop()
    }
  }, [addNotification])
}