import { Button } from '@/components/ui/button'
import { useNextAppointmentForm } from '@/modules/appointment/hooks/useNextAppointmentForm'
import type { AppointmentFormPrefill } from '@/modules/appointment/components/AppointmentFormSheet'
import { ScreeningResource } from '@/modules/screening/services/ScreeningResource'
import { screeningErrorMessage } from '@/modules/screening/utils/screeningErrors'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { toast } from '@/shared/hooks/useToast'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

interface CloseScreeningActionProps {
  screeningId: string
  patient: NonNullable<AppointmentFormPrefill['patient']> | null | undefined
  /** Practitioner of the screened visit: the default for the next appointment. */
  practitionerId?: string | null
  /** Runs once the test is closed and, when offered, the appointment form is closed. */
  onDone: () => void
}

/**
 * Step 3 in one action: closes the scored Prueba EDI (it becomes read-only) and
 * right away opens the next appointment with the date the server suggests.
 */
export function CloseScreeningAction({ screeningId, patient, practitionerId, onDone }: CloseScreeningActionProps) {
  const canClose = usePermissions('update.screening')
  const canBook = usePermissions('create.appointment')
  const queryClient = useQueryClient()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const appointment = useNextAppointmentForm(patient ?? null, onDone, practitionerId)
  const offersAppointment = canBook && !!patient

  if (!canClose) return null

  const handleClose = async () => {
    setIsClosing(true)
    try {
      await ScreeningResource.complete(screeningId)
      toast.success('Prueba EDI cerrada')
      // The record's tests and follow-ups just changed.
      for (const key of ['screening', 'screening-detail', 'follow-up']) {
        void queryClient.invalidateQueries({ queryKey: [key] })
      }
      setConfirmOpen(false)
      if (offersAppointment) await appointment.open()
      else onDone()
    } catch (err) {
      toast.error(screeningErrorMessage(err, 'No se pudo cerrar la Prueba EDI'))
    } finally {
      setIsClosing(false)
    }
  }

  const label = offersAppointment ? 'Cerrar prueba y agendar cita' : 'Cerrar prueba'

  return (
    <>
      <Button onClick={() => setConfirmOpen(true)} disabled={isClosing || appointment.isLoading}>
        {label}
      </Button>
      <ConfirmDialog
        isOpen={confirmOpen}
        title='Cerrar Prueba EDI'
        description={
          offersAppointment
            ? 'Al cerrarla ya no podrás cambiar respuestas. Después te proponemos la fecha de la próxima cita según el resultado.'
            : 'Al cerrarla ya no podrás cambiar respuestas.'
        }
        confirmLabel='Cerrar prueba'
        loadingLabel='Cerrando…'
        isLoading={isClosing}
        onConfirm={() => void handleClose()}
        onCancel={() => setConfirmOpen(false)}
      />
      {offersAppointment && appointment.sheet}
    </>
  )
}
