import { useEffect, useRef } from 'react'
import * as signalR from '@microsoft/signalr'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'

export function useReportHub() {
  const qc            = useQueryClient()
  const connectionRef = useRef<signalR.HubConnection | null>(null)

  useEffect(() => {
    const connection = new signalR.HubConnectionBuilder()
      // O endereço da API vem do ambiente (dev: localhost; produção: o domínio do app)
      .withUrl(`${import.meta.env.VITE_API_URL}/hubs/reports`, {
        accessTokenFactory: () =>
          sessionStorage.getItem('accessToken') ?? '',
        transport: signalR.HttpTransportType.LongPolling,
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Warning)
      .build()

    connectionRef.current = connection

    connection.on('ReportReady', (data: { reportId: string; fileName: string }) => {
      toast.success(i18n.t('reports:exports.ready', { fileName: data.fileName }), {
        duration: 8000,
        action: {
          label:   i18n.t('reports:exports.viewReports'),
          onClick: () => window.location.href = '/exports',
        },
      })
      qc.invalidateQueries({ queryKey: ['reports'] })
    })

    connection
      .start()
      .catch(err => console.warn('SignalR connection failed:', err))

    return () => {
      connection.stop()
    }
  }, [qc])
}