import { Button } from '@/components/ui/button'
import { TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { Pagination } from '@/shared/components/Pagination'
import { PermissionGuard } from '@/shared/components/PermissionGuard'
import { SearchList } from '@/shared/components/SearchList'
import { RowLink } from '@/shared/components/atoms/RowLink'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { TableEmptyState } from '@/shared/components/molecules/TableEmptyState'
import { TableLoadingState } from '@/shared/components/molecules/TableLoadingState'
import { ResponsiveDataTable } from '@/shared/components/molecules/ResponsiveDataTable'
import { patientFullName, type IPatient } from '@/modules/patient/schema'
import { PatientResource } from '@/modules/patient/services/PatientResource'
import { usePatientStore } from '@/modules/patient/store/patientStore'
import { useBaseList } from '@/shared/hooks/useBaseList'
import { useListMemory } from '@/shared/hooks/useListMemory'
import { useMultiplePermissions } from '@/shared/hooks/usePermissions'
import { displayFormatDate } from '@/shared/utils/dateHelper'
import { PatientRowActions } from '@/modules/patient/components/PatientRowActions'
import { Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'

/**
 * REQ-XC-006 — no `useCatalogs` call here (list scope): search is by name/CURP/institutional code
 * only (REQ-CH-001 filter, backend searchableBy), no eager catalog dumps.
 */
export function PatientListPage() {
  const navigate = useNavigate()
  const memory = useListMemory()

  const { onPageChanged, onRemove, onSearch, onReset, paramsSearch, isFiltered } = useBaseList<IPatient>({
    memory,
    store: usePatientStore,
    resource: PatientResource,
    autoInit: true,
    initialSearch: {
      sort: [{ field: 'last_name_paternal', direction: 'asc' }],
      includes: [{ relation: 'sex' }],
    },
  })

  const { entities, pagination, isLoading } = usePatientStore(
    useShallow((s) => ({ entities: s.entities, pagination: s.pagination, isLoading: s.isLoading }))
  )
  const isDeleting = usePatientStore((s) => s.isDeleting)

  const permissions = useMultiplePermissions({
    canCreate: 'create.patient',
    canEdit: 'update.patient',
    canDelete: 'delete.patient',
  })
  const hasRowActions = permissions.canEdit || permissions.canDelete

  const [patientToDelete, setPatientToDelete] = useState<IPatient | null>(null)

  const handleEdit = useCallback((patient: IPatient) => navigate(`/patient/${patient.id}/edit`), [navigate])

  const renderRowActions = (patient: IPatient) => (
    <PatientRowActions
      patient={patient}
      canEdit={permissions.canEdit}
      canDelete={permissions.canDelete}
      onEdit={handleEdit}
      onDelete={setPatientToDelete}
    />
  )

  const handleDeleteConfirm = useCallback(async () => {
    if (!patientToDelete) return
    try {
      await onRemove(patientToDelete)
      setPatientToDelete(null)
    } catch {
      // el toast global ya reporta el error
    }
  }, [patientToDelete, onRemove])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pacientes"
        description="Expediente de pacientes registrados en tu organización"
        actions={
          <PermissionGuard permission="create.patient">
            <Button onClick={() => navigate('/patient/new')} className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Nuevo paciente
            </Button>
          </PermissionGuard>
        }
      />

      <section className="space-y-6">
        <SearchList
          paramsSearch={paramsSearch}
          onSearch={onSearch}
          onReset={onReset}
          placeholder="Buscar por nombre, CURP o código institucional…"
        />

        {isLoading ? (
          <TableLoadingState />
        ) : entities.length === 0 ? (
          <TableEmptyState filtered={isFiltered} />
        ) : (
          <>
            <ResponsiveDataTable<IPatient>
              rows={entities}
              breakpoint="lg"
              onRowClick={(patient) => navigate(`/patient/${patient.id}`)}
              header={
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">No. Expediente</TableHead>
                    <TableHead scope="col">Nombre</TableHead>
                    <TableHead scope="col">CURP</TableHead>
                    <TableHead scope="col">Código institucional</TableHead>
                    <TableHead scope="col">Sexo</TableHead>
                    <TableHead scope="col">Edad</TableHead>
                    <TableHead scope="col" className="hidden md:table-cell">
                      Nacimiento
                    </TableHead>
                    {hasRowActions && <TableHead scope="col" className="text-right" />}
                  </TableRow>
                </TableHeader>
              }
              renderRow={(patient) => (
                <TableRow key={patient.id} className="cursor-pointer">
                  <TableCell className="font-mono tabular-nums">{patient.record_number}</TableCell>
                  <TableCell className="font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <RowLink to={`/patient/${patient.id}`}>{patientFullName(patient)}</RowLink>
                      {patient.curp_mismatch && (
                        <span
                          className="text-xs text-primary"
                          title="El CURP no coincide con la fecha de nacimiento o sexo capturados"
                        >
                          ⚠︎
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono">{patient.curp || '—'}</TableCell>
                  <TableCell>{patient.institutional_code || '—'}</TableCell>
                  <TableCell>{patient.sex?.name ?? '—'}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">{patient.age_label ?? '—'}</TableCell>
                  <TableCell className="hidden font-mono tabular-nums md:table-cell">
                    {displayFormatDate(patient.birth_date, 'mediumDate')}
                  </TableCell>
                  {hasRowActions && (
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      {renderRowActions(patient)}
                    </TableCell>
                  )}
                </TableRow>
              )}
              renderCardTitle={(patient) => patientFullName(patient)}
              renderCardFields={(patient) => [
                {
                  label: 'No. Expediente',
                  value: <span className="font-mono tabular-nums">{patient.record_number}</span>,
                },
                { label: 'CURP', value: <span className="font-mono">{patient.curp || '—'}</span> },
                { label: 'Código institucional', value: patient.institutional_code || '—' },
                { label: 'Sexo', value: patient.sex?.name ?? '—' },
                { label: 'Edad', value: <span className="tabular-nums">{patient.age_label ?? '—'}</span> },
                {
                  label: 'Nacimiento',
                  value: (
                    <span className="font-mono tabular-nums">
                      {displayFormatDate(patient.birth_date, 'mediumDate')}
                    </span>
                  ),
                },
              ]}
              renderActions={hasRowActions ? renderRowActions : undefined}
            />
            <Pagination pagination={pagination} onPageChanged={onPageChanged} />
          </>
        )}
      </section>

      <ConfirmDialog
        isOpen={Boolean(patientToDelete)}
        variant="delete"
        entityName={patientToDelete ? patientFullName(patientToDelete) : undefined}
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setPatientToDelete(null)}
      />
    </div>
  )
}
