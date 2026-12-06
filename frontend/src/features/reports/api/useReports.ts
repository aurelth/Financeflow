import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import api from '@/lib/axios'
import { getApiErrorMessage } from '@/lib/apiError'
import type { Report, CreateReportRequest } from '../types/report.types'

export const useReports = () =>
  useQuery({
    queryKey: ['reports'],
    queryFn: () =>
      api.get<Report[]>('/api/reports').then(r => r.data),
    staleTime: 0,
  })

export const useRequestReport = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateReportRequest) =>
      api.post<Report>('/api/reports/request', data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reports'] })
      toast.success(i18n.t('reports:exports.requested'))
    },
    onError: (err: unknown) =>
      toast.error(getApiErrorMessage(err, i18n.t('reports:exports.requestError'))),
  })
}

export const useDeleteReport = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/api/reports/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reports'] })
      toast.success(i18n.t('reports:exports.removed'))
    },
    onError: () => {
      toast.error(i18n.t('reports:exports.removeError'))
    },
  })
}

export const getReportDownloadUrl = (reportId: string): string =>
  `${import.meta.env.VITE_API_URL}/api/reports/${reportId}/download`