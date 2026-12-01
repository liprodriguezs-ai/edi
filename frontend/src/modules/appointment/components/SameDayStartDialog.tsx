import type { useStartCareGuard } from '@/modules/appointment/hooks/useStartCareGuard'
import { patientFullName } from '@/modules/patient/schema'
import { SameDayScreeningDialog } from '@/modules/screening/components/SameDayScreeningDialog'

interface SameDayStartDialogProps {
  guard: ReturnType<typeof useStartCareGuard>
}

/** "Atender" with a Prueba EDI already done today: attend without a new test, or apply another. */
export function SameDayStartDialog({ guard }: SameDayStartDialogProps) {
  const patient = guard.sameDay?.appointment.patient

  return (
    <SameDayScreeningDialog
      screening={guard.sameDay?.screening ?? null}
      patientName={patient ? patientFullName(patient) : 'El paciente'}
      openExistingLabel='Atender sin aplicar otra'
      onOpenExisting={guard.attendWithoutNew}
      onApplyAnother={guard.applyAnother}
      onCancel={guard.dismiss}
    />
  )
}
