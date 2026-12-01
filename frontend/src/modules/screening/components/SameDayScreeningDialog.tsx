import type { IScreening } from '@/modules/screening/schema'
import { canContinueApplication, screeningStatusLabel } from '@/modules/screening/utils/statusCopy'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'

interface SameDayScreeningDialogProps {
  /** Today's test of the patient; the dialog is open while it is set. */
  screening: IScreening | null
  patientName: string
  /** Label of the way that does NOT create a second test. */
  openExistingLabel: string
  onOpenExisting: () => void
  onApplyAnother: () => void
  onCancel: () => void
}

/**
 * QA 2026-10-25 D2: a second Prueba EDI the same day is allowed (a repeated
 * application can be deliberate) but never silent — a double click, or two
 * people attending the same child, used to create it without notice.
 */
export function SameDayScreeningDialog({
  screening,
  patientName,
  openExistingLabel,
  onOpenExisting,
  onApplyAnother,
  onCancel,
}: SameDayScreeningDialogProps) {
  const statusKey = screening?.screening_status?.key
  const state = canContinueApplication(statusKey) ? 'en captura' : screeningStatusLabel(statusKey).toLowerCase()

  return (
    <ConfirmDialog
      isOpen={screening !== null}
      title='Ya tiene una Prueba EDI hoy'
      description={`${patientName} ya tiene una Prueba EDI de hoy (${state}). Aplicar otra crea una segunda prueba con su propio resultado.`}
      confirmLabel={openExistingLabel}
      secondaryAction={{ label: 'Aplicar otra prueba', onClick: onApplyAnother }}
      onConfirm={onOpenExisting}
      onCancel={onCancel}
    />
  )
}
