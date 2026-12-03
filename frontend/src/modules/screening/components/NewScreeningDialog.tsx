import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { ApplyModeFields, type ApplyMode } from '@/modules/screening/components/ApplyModeFields'
import type { IScreening } from '@/modules/screening/schema'
import { CHOSEN_GROUP_PARAM } from '@/modules/screening/utils/ageGroupCopy'
import { findToday, type TodayState } from '@/modules/screening/utils/screeningStart'
import { VisitResource } from '@/modules/visit/services/VisitResource'
import { ApiError, formatApiErrorMessage } from '@/shared/api/apiClient'
import { sessionStore } from '@/shared/auth/sessionStore'
import { Callout } from '@/shared/components/atoms/Callout'
import { InlineLoading } from '@/shared/components/molecules/InlineLoading'
import { ModalCancelButton } from '@/shared/components/ModalCancelButton'
import { Modal } from '@/shared/components/Modal'
import { SearchSelect } from '@/shared/components/SearchSelect'
import { CatalogType, useCatalogs, type ICatalogItem } from '@/shared/hooks/useCatalogs'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useTenantTimeZone } from '@/shared/hooks/useTenantTimeZone'
import { toast } from '@/shared/hooks/useToast'
import { displayFormatDate } from '@/shared/utils/dateHelper'
import { tenantToday } from '@/shared/utils/tenantTime'
import { TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from 'zustand'
import { practitionerName } from '@/shared/utils/practitionerName'

interface NewScreeningPatient {
  id: string
}

interface NewScreeningDialogProps {
  isOpen: boolean
  patient: NewScreeningPatient
  /** An unfinished test of the patient (any day): offered first, never forced. */
  openScreening?: IScreening | null
  /** `chosen` opens it as "Prueba EDI a elección" (the record menu shortcut). */
  initialMode?: ApplyMode
  onClose: () => void
}

type PractitionerItem = ICatalogItem & {
  user_id?: string | null
  user?: { id?: string; name?: string; full_name?: string } | null
}

type DialogTodayState = { kind: 'loading' } | TodayState

/**
 * "Nueva Prueba EDI" from the patient record. A test always hangs from a visit,
 * so the dialog reuses today's visit when it has no test yet, continues the
 * test already started today, or creates today's visit (the user's own
 * practitioner profile as default; the server assigns the organization's single
 * health center) before opening the capture.
 */
export function NewScreeningDialog(props: NewScreeningDialogProps) {
  if (!props.isOpen) return null
  return <NewScreeningDialogBody {...props} />
}

function NewScreeningDialogBody({
  patient,
  openScreening,
  initialMode,
  onClose,
}: NewScreeningDialogProps) {
  const navigate = useNavigate()
  const canRegisterPractitioner = usePermissions('read.practitioner_profile')
  const timeZone = useTenantTimeZone()
  const today = tenantToday(timeZone)
  const userId = useStore(sessionStore, (state) => state.profile?.user?.id)

  const [todayState, setTodayState] = useState<DialogTodayState>({ kind: 'loading' })
  const [mode, setMode] = useState<ApplyMode>(initialMode ?? 'age')
  const [ageGroupId, setAgeGroupId] = useState<string | null>(null)
  const [chosenPractitionerId, setChosenPractitionerId] = useState<string | null>(null)
  const [isStarting, setIsStarting] = useState(false)

  const { catalogs, isLoading: isLoadingCatalogs } = useCatalogs(
    useMemo(
      () => ({
        [CatalogType.PRACTITIONER_PROFILE]: { _with: 'user' },
      }),
      []
    )
  )
  const practitioners = (catalogs[CatalogType.PRACTITIONER_PROFILE] ?? []) as PractitionerItem[]
  const ownPractitionerId =
    practitioners.find((item) => (item.user_id ?? item.user?.id) === userId)?.id ?? null
  const practitionerId = chosenPractitionerId ?? ownPractitionerId

  useEffect(() => {
    let cancelled = false
    findToday(patient.id, today)
      .then((state) => {
        if (!cancelled) setTodayState(state)
      })
      .catch(() => {
        if (!cancelled) setTodayState({ kind: 'none' })
      })
    return () => {
      cancelled = true
    }
  }, [patient.id, today])

  const hasChoices =
    mode !== (initialMode ?? 'age') || ageGroupId !== null || chosenPractitionerId !== null

  const needsVisit = todayState.kind === 'none'
  const canStart =
    !isStarting &&
    (todayState.kind === 'free-visit' || (needsVisit && practitionerId !== null)) &&
    (mode === 'age' || ageGroupId !== null)

  const start = async () => {
    setIsStarting(true)
    try {
      const visit =
        todayState.kind === 'free-visit'
          ? todayState.visit
          : await VisitResource.create({
              patient_id: patient.id,
              practitioner_id: practitionerId ?? '',
              physical_receipt_number: '',
              visit_date: today,
            })
      const query =
        mode === 'chosen' && ageGroupId
          ? `?${new URLSearchParams({ [CHOSEN_GROUP_PARAM]: ageGroupId }).toString()}`
          : ''
      onClose()
      navigate(`/screening/apply/${visit.id}${query}`)
    } catch (err) {
      if (err instanceof ApiError) {
        const { title, description } = formatApiErrorMessage(err)
        toast.error(title, description)
      } else {
        toast.error('No se pudo empezar la Prueba EDI')
      }
    } finally {
      setIsStarting(false)
    }
  }

  const inProgress = todayState.kind === 'in-progress' ? todayState.screening : null
  // Today's open test already takes over the dialog; an older one is only a warning.
  const olderOpen = !inProgress && openScreening ? openScreening : null
  const continueTest = (id: string) => {
    onClose()
    navigate(`/screening/${id}/apply`)
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      isDirty={hasChoices}
      title='Nueva Prueba EDI'
      footer={
        <>
          <ModalCancelButton disabled={isStarting} />
          {inProgress ? (
            <Button type='button' onClick={() => continueTest(inProgress.id)}>
              Continuar captura
            </Button>
          ) : (
            <Button
              type='button'
              onClick={() => void start()}
              disabled={!canStart}
              loading={isStarting}
            >
              Empezar Prueba EDI
            </Button>
          )}
        </>
      }
    >
      {todayState.kind === 'loading' ? (
        <InlineLoading name='new-screening-today' className='py-3' />
      ) : inProgress ? (
        <p className='text-sm text-muted-foreground'>
          Este paciente ya tiene una Prueba EDI empezada hoy. Continúa esa captura en lugar de abrir
          otra.
        </p>
      ) : (
        <FieldGroup>
          {olderOpen && (
            <Callout icon={TriangleAlert} tone='warning'>
              <div className='flex flex-wrap items-center justify-between gap-3'>
                <p className='text-sm'>
                  Este paciente tiene una Prueba EDI sin terminar del{' '}
                  {displayFormatDate(olderOpen.visit?.visit_date, 'mediumDate')}. Puedes continuarla
                  o empezar una nueva.
                </p>
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  onClick={() => continueTest(olderOpen.id)}
                >
                  Continuar esa prueba
                </Button>
              </div>
            </Callout>
          )}
          {todayState.kind === 'free-visit' ? (
            <p className='text-sm text-muted-foreground'>
              Se usará la visita de hoy{' '}
              <span className='font-mono text-foreground'>{todayState.visit.receipt_number}</span>.
            </p>
          ) : (
            <>
              <p className='text-sm text-muted-foreground'>
                Se registrará la visita de hoy para este paciente.
              </p>
              <Field>
                <FieldLabel htmlFor='new-screening-practitioner' required>
                  Profesional que aplica
                </FieldLabel>
                <SearchSelect<PractitionerItem>
                  id='new-screening-practitioner'
                  value={practitionerId}
                  onChange={(value) => setChosenPractitionerId((value as string | null) ?? null)}
                  options={practitioners}
                  getOptionLabel={(item) => practitionerName(item, 'Profesional')}
                  isLoading={isLoadingCatalogs}
                  isDisabled={isStarting}
                  placeholder='Seleccionar…'
                />
                {!isLoadingCatalogs && practitioners.length === 0 ? (
                  <Callout icon={TriangleAlert} tone='warning'>
                    No hay profesionales registrados en tu organización. Cada Prueba EDI se registra
                    con quien la aplica.{' '}
                    {canRegisterPractitioner ? (
                      <Link to='/practitioner' className='font-medium underline underline-offset-2'>
                        Registrar profesional
                      </Link>
                    ) : (
                      'Pide a la administración que registre uno.'
                    )}
                  </Callout>
                ) : (
                  <FieldDescription>Por defecto, tu perfil de profesional.</FieldDescription>
                )}
              </Field>
            </>
          )}
          <ApplyModeFields
            mode={mode}
            onModeChange={setMode}
            ageGroupId={ageGroupId}
            onAgeGroupChange={setAgeGroupId}
            disabled={isStarting}
          />
        </FieldGroup>
      )}
    </Modal>
  )
}
