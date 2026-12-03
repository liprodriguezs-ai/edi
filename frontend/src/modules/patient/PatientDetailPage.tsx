import { PageLoader } from '@/shared/components/PageLoader'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { ResultColorPill } from '@/shared/components/atoms/ResultColorPill'
import { PermissionGuard } from '@/shared/components/PermissionGuard'
import { EntityNotFound } from '@/shared/components/EntityNotFound'
import { Panel } from '@/shared/components/molecules/Panel'
import { patientFullName } from '@/modules/patient/schema'
import { usePublishRecordPatient, useRecordRoute } from '@/modules/patient/recordContext'
import {
  recordPanelPermission,
  useRecordPanel,
  type RecordPanelKind,
} from '@/modules/patient/recordPanels'
import {
  DEFAULT_RECORD_SECTION,
  NEW_TEST_PARAM,
  recordSectionLabel,
  type RecordSection,
} from '@/modules/patient/recordSections'
import { BirthRecordForm } from '@/modules/patient/components/BirthRecordForm'
import { PatientDataSection } from '@/modules/patient/components/PatientDataSection'
import { PatientFormSheet } from '@/modules/patient/components/PatientFormSheet'
import { PatientSummaryCards } from '@/modules/patient/components/PatientSummaryCards'
import { PatientVisitsPanel } from '@/modules/patient/components/PatientVisitsPanel'
import {
  lastScoredScreening,
  latestOpenScreening,
  usePatient,
  usePatientFollowUps,
  usePatientNextAppointment,
  usePatientScreenings,
} from '@/modules/patient/hooks/usePatientRecord'
import { AppointmentFormSheet } from '@/modules/appointment/components/AppointmentFormSheet'
import { PatientAppointmentsPanel } from '@/modules/appointment/components/PatientAppointmentsPanel'
import { PatientNutritionTab } from '@/modules/nutrition/components/PatientNutritionTab'
import { PatientScreeningsPanel } from '@/modules/screening/components/PatientScreeningsPanel'
import { FollowUpDetailSheet } from '@/modules/followUp/components/FollowUpDetailSheet'
import { PatientFollowUpsPanel } from '@/modules/followUp/components/PatientFollowUpsPanel'
import { isOpenFollowUp } from '@/modules/followUp/utils/statusCopy'
import { NewScreeningDialog } from '@/modules/screening/components/NewScreeningDialog'
import { useStartScreening } from '@/modules/screening/hooks/useStartScreening'
import { SameDayScreeningDialog } from '@/modules/screening/components/SameDayScreeningDialog'
import { ChosenGroupStep } from '@/modules/screening/components/ChosenGroupStep'
import { useMultiplePermissions, usePermissions } from '@/shared/hooks/usePermissions'
import { useTenantTimeZone } from '@/shared/hooks/useTenantTimeZone'
import { formatCivilAge } from '@/shared/utils/ageFormat'
import {
  ageWithCorrectedCopy,
  usePatientCorrectedAge,
} from '@/modules/patient/hooks/usePatientCorrectedAge'
import { tenantToday } from '@/shared/utils/tenantTime'
import { CalendarPlus, ClipboardCheck, Pencil } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'

/**
 * Expediente clínico del paciente (odd/tasks/edi-clinical-record.md S4,
 * odd/tasks/patient-record-navigation.md): the center of the clinical work.
 *
 * - The record menu lives in the app sidebar (`PatientRecordNav`); this page
 *   shows the section picked there through `?tab=` (`recordContext.ts`).
 * - Creating, editing or viewing something opens a record panel on top
 *   (`?panel=`, `recordPanels.ts`), so the user never leaves the record. Only
 *   the EDI capture is a page of its own, and it keeps the record menu.
 * - Both maps below are typed over every section and every panel: a new one
 *   without its content does not compile.
 *
 * "Prueba EDI a elección" in the menu adds `?nueva=eleccion`, which shows the
 * group picker in the record (today's visit is resolved only on "Empezar");
 * "Nueva Prueba EDI" starts it straight by age. The dialog only opens when the
 * user has no practitioner profile to register today's visit with.
 */
/** A section opened by URL without read access says so instead of rendering blank. */
const NO_ACCESS = (
  <p className='py-6 text-sm text-muted-foreground'>No tienes acceso a esta sección.</p>
)

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>()
  // Another patient is another page: no panel or form of the previous one survives.
  return <PatientRecord key={id} id={id} />
}

function PatientRecord({ id }: { id: string | undefined }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const timeZone = useTenantTimeZone()
  const route = useRecordRoute()
  const { panel, open: openPanel, close: closePanel } = useRecordPanel()

  const [isBookingOpen, setIsBookingOpen] = useState(false)

  const permissions = useMultiplePermissions({
    createScreening: 'create.screening',
    readAppointments: 'read.appointment',
    readFollowUps: 'read.follow_up',
    readScreenings: 'read.screening',
  })
  const canOpenPanel = usePermissions(panel ? recordPanelPermission(panel.kind) : '')

  const patientId = id ?? ''
  const patientQuery = usePatient(patientId)
  const patient = patientQuery.data ?? null
  usePublishRecordPatient(undefined, { unavailable: patientQuery.isError && !patient })
  const correctedAge = usePatientCorrectedAge(patient)
  const screenings = usePatientScreenings(patientId, Boolean(id) && permissions.readScreenings)
  const nextAppointment = usePatientNextAppointment(
    patientId,
    Boolean(id) && permissions.readAppointments
  )
  const followUps = usePatientFollowUps(patientId, Boolean(id) && permissions.readFollowUps)

  const section: RecordSection = route?.section ?? DEFAULT_RECORD_SECTION
  const isChosenTestRequested = Boolean(route?.isChosenTestOpen) && permissions.createScreening

  const startScreening = useStartScreening(patientId)
  const { start: startTest } = startScreening

  const closeNewScreening = () => {
    startScreening.closeDialog()
    if (searchParams.has(NEW_TEST_PARAM)) {
      const next = new URLSearchParams(searchParams)
      next.delete(NEW_TEST_PARAM)
      setSearchParams(next, { replace: true })
    }
  }

  if (!id) return <Navigate to='/patient' replace />

  if (patientQuery.isLoading) {
    return <PageLoader />
  }

  if (!patient) {
    return (
      <EntityNotFound
        title='No se encontró el expediente'
        backTo='/patient'
        backLabel='Volver a pacientes'
      />
    )
  }

  const lastScreening = lastScoredScreening(screenings.data ?? [])
  const openScreening = latestOpenScreening(screenings.data ?? [])
  const ageLabel = ageWithCorrectedCopy(
    formatCivilAge(patient.birth_date, tenantToday(timeZone)),
    correctedAge
  )

  const sectionContent: Record<RecordSection, () => ReactNode> = {
    resumen: () => (
      <PatientSummaryCards
        patientId={id}
        timeZone={timeZone}
        nextAppointment={nextAppointment.data ?? null}
        lastScreening={lastScreening}
        openFollowUps={(followUps.data ?? []).filter(isOpenFollowUp)}
        isLoading={screenings.isLoading}
        canReadScreenings={permissions.readScreenings}
        canReadFollowUps={permissions.readFollowUps}
      />
    ),
    datos: () => <PatientDataSection patient={patient} />,
    perinatales: () => (
      <Panel title='Antecedentes perinatales'>
        <BirthRecordForm patientId={id} />
      </Panel>
    ),
    pruebas: () => (
      <PermissionGuard permission='read.screening' fallback={NO_ACCESS}>
        {isChosenTestRequested ? (
          <ChosenGroupStep
            onStart={(ageGroupId) => void startTest('chosen', { ageGroupId })}
            onCancel={closeNewScreening}
            isStarting={startScreening.isStarting}
          />
        ) : (
          <PatientScreeningsPanel
            screenings={screenings.data ?? []}
            birthDate={patient.birth_date}
            isLoading={screenings.isLoading}
            onNew={() => void startTest('age')}
          />
        )}
      </PermissionGuard>
    ),
    nutricion: () => (
      <PermissionGuard permission='read.nutritional_assessment' fallback={NO_ACCESS}>
        <PatientNutritionTab patientId={id} />
      </PermissionGuard>
    ),
    citas: () => (
      <PermissionGuard permission='read.appointment' fallback={NO_ACCESS}>
        <PatientAppointmentsPanel patient={patient} />
      </PermissionGuard>
    ),
    seguimientos: () => (
      <PermissionGuard permission='read.follow_up' fallback={NO_ACCESS}>
        <PatientFollowUpsPanel
          patientId={id}
          followUps={followUps.data ?? []}
          isLoading={followUps.isLoading}
        />
      </PermissionGuard>
    ),
    visitas: () => <PatientVisitsPanel patientId={id} screenings={screenings.data ?? []} />,
  }

  const panelSheet: Record<RecordPanelKind, () => ReactNode> = {
    'editar-paciente': () => <PatientFormSheet isOpen patient={patient} onClose={closePanel} />,
    seguimiento: () => <FollowUpDetailSheet followUpId={panel?.ref ?? null} onClose={closePanel} />,
  }

  return (
    <div className='space-y-6'>
      <PageHeader
        title={recordSectionLabel(section)}
        description={
          <>
            {patientFullName(patient)} · {ageLabel}
          </>
        }
        meta={
          lastScreening?.result_color ? (
            <span className='flex items-center gap-2 text-xs'>
              Última Prueba EDI
              <ResultColorPill colorKey={lastScreening.result_color.key} />
            </span>
          ) : undefined
        }
        actions={
          <div className='flex flex-wrap gap-2'>
            <PermissionGuard permission='update.patient'>
              <Button
                variant='outline'
                onClick={() => openPanel({ kind: 'editar-paciente', ref: null })}
              >
                <Pencil className='size-4' aria-hidden />
                Editar
              </Button>
            </PermissionGuard>
            <PermissionGuard permission='create.appointment'>
              <Button variant='outline' onClick={() => setIsBookingOpen(true)}>
                <CalendarPlus className='size-4' aria-hidden />
                Agendar cita
              </Button>
            </PermissionGuard>
            <PermissionGuard permission='create.screening'>
              <Button onClick={() => void startTest('age')} loading={startScreening.isStarting}>
                <ClipboardCheck className='size-4' aria-hidden />
                Nueva Prueba EDI
              </Button>
            </PermissionGuard>
          </div>
        }
      />

      {sectionContent[section]()}

      {panel && canOpenPanel && panelSheet[panel.kind]()}

      <NewScreeningDialog
        key={startScreening.needsDialogMode ?? 'closed'}
        isOpen={startScreening.needsDialogMode !== null}
        patient={patient}
        openScreening={openScreening}
        initialMode={startScreening.needsDialogMode ?? 'age'}
        onClose={closeNewScreening}
      />
      <SameDayScreeningDialog
        screening={startScreening.sameDayScreening}
        patientName={patientFullName(patient)}
        openExistingLabel='Ver la prueba de hoy'
        onOpenExisting={startScreening.openSameDay}
        onApplyAnother={startScreening.applyAnother}
        onCancel={startScreening.dismissSameDay}
      />
      <AppointmentFormSheet
        isOpen={isBookingOpen}
        mode='book'
        prefill={{ patient }}
        onClose={() => setIsBookingOpen(false)}
      />
    </div>
  )
}
