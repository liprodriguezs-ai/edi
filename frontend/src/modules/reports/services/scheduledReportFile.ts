import { apiClient } from '@/shared/api/apiClient'

/** The generated file of a scheduled report; the server gives it only to its recipient. */
export async function downloadScheduledReport(id: string, file: string): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(
    `/reports/scheduled/${encodeURIComponent(id)}/file/${encodeURIComponent(file)}`,
    { responseType: 'blob', timeout: 0 }
  )
  return data
}
