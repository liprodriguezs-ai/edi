import type { IPatientReportQuery } from '@/modules/reports/schema'
import { toPatientReportQuery } from '@/modules/reports/services/PatientReportResource'
import { toast } from '@/shared/hooks/useToast'
import type { ISearchParams } from '@/shared/interfaces/list.types'
import { saveBlob } from '@/shared/utils/saveBlob'
import { useCallback, useState } from 'react'

interface ExportableResource {
  exportXlsx: (_query: IPatientReportQuery) => Promise<Blob>
}

/**
 * "Exportar Excel" for the per-patient reports: downloads the SAME filters
 * the list shows (search, centers, date range), all pages — no page/limit.
 */
export function usePatientReportExport(
  resource: ExportableResource,
  paramsSearch: ISearchParams,
  fileName: string
) {
  const [isExporting, setIsExporting] = useState(false)

  const onExport = useCallback(async () => {
    setIsExporting(true)
    try {
      const { filters, search } = paramsSearch
      const blob = await resource.exportXlsx(toPatientReportQuery({ filters, search }))

      if (blob.size <= 0) {
        toast.info('No hay datos para exportar')
        return
      }

      saveBlob(blob, `${fileName}.xlsx`)
      toast.success('Reporte descargado correctamente')
    } catch {
      toast.error('Error al descargar el reporte, inténtalo más tarde')
    } finally {
      setIsExporting(false)
    }
  }, [resource, paramsSearch, fileName])

  return { onExport, isExporting }
}
