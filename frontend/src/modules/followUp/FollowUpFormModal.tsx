import { ModalCancelButton } from '@/shared/components/ModalCancelButton'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { patientFullName } from '@/modules/patient/schema'
import type { IPatient } from '@/modules/patient/schema'
import { PatientResource } from '@/modules/patient/services/PatientResource'
import { followUpFormSchema, type FollowUpFormValues } from '@/modules/followUp/schema'
import { FollowUpResource } from '@/modules/followUp/services/FollowUpResource'
import { followUpErrorCode, followUpErrorMessage } from '@/modules/followUp/utils/followUpErrors'
import { apiClient } from '@/shared/api/apiClient'
import { Modal } from '@/shared/components/Modal'
import { RequiredFieldsLegend } from '@/shared/components/RequiredFieldsLegend'
import { SearchSelect } from '@/shared/components/SearchSelect'
import { CatalogType, useLazyCatalogs } from '@/shared/hooks/useCatalogs'
import { toast } from '@/shared/hooks/useToast'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'

interface CompletedScreeningOption {
  id: string
  visit_date?: string | null
}

interface FollowUpFormModalProps {
  onClose: () => void
  onCreated: () => void
}

const CATALOG_REQUEST = {
  [CatalogType.FOLLOW_UP_TYPE]: { _sort: 'sort_order' },
  [CatalogType.REFERRAL_SPECIALTY]: { _sort: 'name' },
}

/**
 * REQ-FUP-009/006 — manual create: patient → completed screening → type →
 * due date. Catalogs load on open (not eagerly on the list page).
 */
export function FollowUpFormModal({ onClose, onCreated }: FollowUpFormModalProps) {
  const [isSaving, setIsSaving] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState<IPatient | null>(null)
  const [screeningOptions, setScreeningOptions] = useState<CompletedScreeningOption[]>([])
  const [isLoadingScreenings, setIsLoadingScreenings] = useState(false)

  const catalogs = useLazyCatalogs(useMemo(() => CATALOG_REQUEST, []))
  const { enable: enableCatalogs } = catalogs
  useEffect(() => {
    enableCatalogs()
  }, [enableCatalogs])

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FollowUpFormValues>({
    resolver: zodResolver(followUpFormSchema),
    defaultValues: { screening_id: '', follow_up_type_id: '', due_date: '', referral_specialty_id: '', notes: '' },
  })

  const followUpTypeId = watch('follow_up_type_id')
  const followUpTypes = catalogs.catalogs[CatalogType.FOLLOW_UP_TYPE] ?? []
  const specialties = catalogs.catalogs[CatalogType.REFERRAL_SPECIALTY] ?? []
  const selectedType = followUpTypes.find((t) => t.id === followUpTypeId)
  const isReferral = selectedType?.key === 'specialist_referral'

  const loadPatientOptions = async (term: string) => PatientResource.searchByTerm(term)

  const handlePatientChange = async (value: string | string[] | null) => {
    const id = Array.isArray(value) ? value[0] : value
    setValue('screening_id', '')

    if (!id) {
      setSelectedPatient(null)
      setScreeningOptions([])
      return
    }

    setIsLoadingScreenings(true)
    try {
      const patient = await PatientResource.show(id)
      setSelectedPatient(patient)

      const { data } = await apiClient.post<{
        data: Array<{ id: string; visit?: { visit_date?: string }; screening_status?: { key?: string } }>
      }>('/screening/search?limit=25', {
        filters: [{ field: 'patient_id', operator: '=', value: id }],
        includes: [{ relation: 'screening_status' }, { relation: 'visit' }],
      })

      const completed = data.data
        .filter((s) => s.screening_status?.key === 'completed')
        .map((s) => ({ id: s.id, visit_date: s.visit?.visit_date ?? null }))

      setScreeningOptions(completed)
    } catch {
      toast.error('No se pudieron cargar las Pruebas EDI del paciente')
    } finally {
      setIsLoadingScreenings(false)
    }
  }

  const doSubmit = handleSubmit(async (values) => {
    setIsSaving(true)
    try {
      await FollowUpResource.create(values)
      toast.success('Seguimiento creado')
      onCreated()
    } catch (err) {
      const code = followUpErrorCode(err)
      if (code === 'SCREENING_NOT_ELIGIBLE') {
        toast.error('El paciente no tiene una Prueba EDI completada elegible.')
      } else if (code === 'FOLLOW_UP_DUPLICATE') {
        toast.error('Ya existe un seguimiento de este tipo para esa Prueba EDI.')
      } else {
        toast.error(followUpErrorMessage(err, 'No se pudo crear el seguimiento'))
      }
    } finally {
      setIsSaving(false)
    }
  })

  return (
    <Modal
      isOpen
      isDirty={isDirty || selectedPatient !== null}
      onClose={onClose}
      title="Nuevo seguimiento"
      footer={
        <>
          <ModalCancelButton disabled={isSaving} />
          <Button type="button" onClick={() => void doSubmit()} loading={isSaving}>
            Crear seguimiento
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void doSubmit(e)
        }}
      >
        <RequiredFieldsLegend />
        <FieldGroup>
          <Field>
            <FieldLabel required>Paciente</FieldLabel>
            <SearchSelect<IPatient>
              value={selectedPatient?.id ?? null}
              onChange={handlePatientChange}
              loadOptions={loadPatientOptions}
              selectedOptions={selectedPatient ? [selectedPatient] : []}
              getOptionLabel={(patient) => patientFullName(patient)}
              placeholder="Buscar paciente…"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="follow-up-screening" required>
              Prueba EDI completada
            </FieldLabel>
            <Select
              value={watch('screening_id')}
              onValueChange={(value) => setValue('screening_id', value, { shouldValidate: true, shouldDirty: true })}
              disabled={!selectedPatient || isLoadingScreenings}
            >
              <SelectTrigger id="follow-up-screening">
                <SelectValue placeholder={isLoadingScreenings ? 'Cargando…' : 'Selecciona una Prueba EDI'} />
              </SelectTrigger>
              <SelectContent>
                {screeningOptions.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.visit_date ?? option.id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError>{errors.screening_id?.message}</FieldError>
          </Field>

          <Field>
            <FieldLabel htmlFor="follow-up-type" required>
              Tipo de seguimiento
            </FieldLabel>
            <Select
              value={followUpTypeId}
              onValueChange={(value) => setValue('follow_up_type_id', value, { shouldValidate: true, shouldDirty: true })}
            >
              <SelectTrigger id="follow-up-type">
                <SelectValue placeholder="Selecciona un tipo" />
              </SelectTrigger>
              <SelectContent>
                {followUpTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError>{errors.follow_up_type_id?.message}</FieldError>
          </Field>

          {isReferral && (
            <Field>
              <FieldLabel htmlFor="follow-up-specialty">Especialidad sugerida</FieldLabel>
              <Select
                value={watch('referral_specialty_id') ?? ''}
                onValueChange={(value) => setValue('referral_specialty_id', value, { shouldDirty: true })}
              >
                <SelectTrigger id="follow-up-specialty">
                  <SelectValue placeholder="Opcional" />
                </SelectTrigger>
                <SelectContent>
                  {specialties.map((specialty) => (
                    <SelectItem key={specialty.id} value={specialty.id}>
                      {specialty.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}

          <Field>
            <FieldLabel htmlFor="follow-up-due-date" required>
              Fecha límite
            </FieldLabel>
            <Input id="follow-up-due-date" type="date" disabled={isSaving} {...register('due_date')} />
            <FieldError>{errors.due_date?.message}</FieldError>
          </Field>

          <Field>
            <FieldLabel htmlFor="follow-up-notes">Notas</FieldLabel>
            <Textarea id="follow-up-notes" rows={3} disabled={isSaving} {...register('notes')} />
          </Field>
        </FieldGroup>
      </form>
    </Modal>
  )
}
