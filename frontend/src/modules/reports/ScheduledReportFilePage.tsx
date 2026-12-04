import { Button } from '@/components/ui/button'
import { downloadScheduledReport } from '@/modules/reports/services/scheduledReportFile'
import { ApiError } from '@/shared/api/apiClient'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { EntityNotFound } from '@/shared/components/EntityNotFound'
import { toast } from '@/shared/hooks/useToast'
import { saveBlob } from '@/shared/utils/saveBlob'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'

/** Where the "Reporte programado listo" notification leads: the file asks for the session. */
export function ScheduledReportFilePage() {
  const { id = '', file = '' } = useParams<{ id: string; file: string }>()
  // Another report starts clean.
  return <ReportFile key={`${id}/${file}`} id={id} file={file} />
}

function ReportFile({ id, file }: { id: string; file: string }) {
  const [isDownloading, setIsDownloading] = useState(false)
  const [isMissing, setIsMissing] = useState(false)

  const download = async () => {
    setIsDownloading(true)
    try {
      saveBlob(await downloadScheduledReport(id, file), file)
      toast.success('Reporte descargado correctamente')
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setIsMissing(true)
      else toast.error('Error al descargar el reporte, inténtalo más tarde')
    } finally {
      setIsDownloading(false)
    }
  }

  if (isMissing) {
    return (
      <EntityNotFound
        title='No se encontró el reporte'
        description='El archivo ya no existe o es de otra persona.'
        backTo='/'
        backLabel='Volver al inicio'
      />
    )
  }

  return (
    <div className='space-y-6'>
      <PageHeader title='Reporte programado' description={file} />
      <Button onClick={() => void download()} loading={isDownloading}>
        <Download className='size-4' aria-hidden />
        {isDownloading ? 'Descargando…' : 'Descargar Excel'}
      </Button>
    </div>
  )
}
