import { Button } from '@/components/ui/button'
import { patientFullName, type IPatient } from '@/modules/patient/schema'
import { Pencil, Trash2 } from 'lucide-react'

interface PatientRowActionsProps {
  patient: IPatient
  canEdit: boolean
  canDelete: boolean
  onEdit: (_patient: IPatient) => void
  onDelete: (_patient: IPatient) => void
}

/** Row actions of the patient list (table row and mobile card). */
export function PatientRowActions({ patient, canEdit, canDelete, onEdit, onDelete }: PatientRowActionsProps) {
  const fullName = patientFullName(patient)

  return (
    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      {canEdit && (
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-muted-foreground hover:text-foreground"
          onClick={() => onEdit(patient)}
          aria-label={`Editar ${fullName}`}
          title="Editar paciente"
        >
          <Pencil className="size-4" />
        </Button>
      )}
      {canDelete && (
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-muted-foreground hover:text-destructive"
          onClick={() => onDelete(patient)}
          aria-label={`Eliminar ${fullName}`}
          title="Eliminar paciente"
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  )
}
