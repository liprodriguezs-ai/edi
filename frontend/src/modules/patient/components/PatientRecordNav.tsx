import { ArrowLeftRight, ChevronLeft } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { NavSkeleton } from '@/components/nav-skeleton'
import {
  ageWithCorrectedCopy,
  usePatientCorrectedAge,
} from '@/modules/patient/hooks/usePatientCorrectedAge'
import { usePatient, usePatientFollowUps } from '@/modules/patient/hooks/usePatientRecord'
import type { RecordRoute } from '@/modules/patient/recordContext'
import { useRecordOrigin } from '@/modules/patient/recordOrigin'
import {
  recordNavGroups,
  visibleRecordNavGroups,
  type RecordNavItem,
} from '@/modules/patient/recordSections'
import { patientFullName, type IPatient } from '@/modules/patient/schema'
import { isOpenFollowUp } from '@/modules/followUp/utils/statusCopy'
import { useCloseMobileSidebar } from '@/shared/hooks/useCloseMobileSidebar'
import { useMultiplePermissions } from '@/shared/hooks/usePermissions'
import { useCommandPalette } from '@/shared/store/commandPaletteStore'
import { useTenantTimeZone } from '@/shared/hooks/useTenantTimeZone'
import { formatCivilAge } from '@/shared/utils/ageFormat'
import { tenantToday } from '@/shared/utils/tenantTime'

const NAV_PERMISSIONS = {
  'read.patient': 'read.patient',
  'read.screening': 'read.screening',
  'create.screening': 'create.screening',
  'read.nutritional_assessment': 'read.nutritional_assessment',
  'read.appointment': 'read.appointment',
  'read.follow_up': 'read.follow_up',
} as const

function initials(patient: IPatient): string {
  return `${patient.first_name.charAt(0)}${patient.last_name_paternal.charAt(0)}`.toUpperCase()
}

/** Name on top (next to the initials), age and sex on their own line below. */
function PatientCard({ patient }: { patient: IPatient }) {
  const timeZone = useTenantTimeZone()
  const correctedAge = usePatientCorrectedAge(patient)
  const age = ageWithCorrectedCopy(
    formatCivilAge(patient.birth_date, tenantToday(timeZone)),
    correctedAge
  )
  const details = [age, patient.sex?.name].filter(Boolean).join(' · ')

  return (
    <div className='flex flex-col gap-2.5 border border-sidebar-border bg-muted p-3 group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0'>
      <div className='flex items-center gap-3'>
        <span
          aria-hidden
          className='grid size-9 flex-none place-items-center bg-accent text-[13px] font-bold text-accent-foreground group-data-[collapsible=icon]:size-8'
        >
          {initials(patient)}
        </span>
        <span className='min-w-0 text-sm leading-snug font-bold text-foreground group-data-[collapsible=icon]:hidden'>
          {patientFullName(patient)}
        </span>
      </div>
      <span className='border-t border-sidebar-border pt-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden'>
        {details}
      </span>
    </div>
  )
}

/**
 * Record menu shown in the app sidebar on every screen of the record (see
 * `recordContext.ts`): the patient on top and the record options below,
 * grouped like the legacy "expediente" menu. Each option is a link to its
 * `?tab=`, so the browser history and shared links keep working. While the
 * open screen has not resolved its patient yet, the options wait in a skeleton.
 */
export function PatientRecordNav({ route }: { route: RecordRoute }) {
  const { patientId, section, isChosenTestOpen } = route
  const { data: patient } = usePatient(patientId ?? '')
  const permissions = useMultiplePermissions(NAV_PERMISSIONS)
  const closeMobileSidebar = useCloseMobileSidebar()
  const origin = useRecordOrigin()
  const openSearch = useCommandPalette((store) => store.setOpen)
  // The record page already asks for them; a test screen would add a request just for a number.
  const isRecordHome = useLocation().pathname.startsWith('/patient/') && Boolean(patientId)
  const { data: followUps } = usePatientFollowUps(
    patientId ?? '',
    isRecordHome && permissions['read.follow_up']
  )
  const openFollowUps = isRecordHome ? (followUps ?? []).filter(isOpenFollowUp).length : 0

  const isActive = (item: RecordNavItem) =>
    item.opensChosenTest ? isChosenTestOpen : item.section === section && !isChosenTestOpen

  const groups = patientId
    ? visibleRecordNavGroups(
        recordNavGroups(patientId),
        (permission) => permissions[permission as keyof typeof NAV_PERMISSIONS] ?? false
      )
    : []

  return (
    <>
      <SidebarGroup className='gap-3'>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip={origin.label}
              className='text-muted-foreground'
            >
              <Link to={origin.to} state={origin.state} onClick={closeMobileSidebar}>
                <ChevronLeft />
                <span>{origin.label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {patient && <PatientCard patient={patient} />}
        {permissions['read.patient'] && (
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip='Cambiar de paciente'
              onClick={() => {
                closeMobileSidebar()
                openSearch(true)
              }}
            >
              <ArrowLeftRight />
              <span>Cambiar de paciente</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        )}
      </SidebarGroup>

      {!patientId && <NavSkeleton />}

      {groups.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
          <SidebarMenu>
            {group.items.map((item) => (
              <SidebarMenuItem key={item.label}>
                <SidebarMenuButton asChild tooltip={item.label} isActive={isActive(item)}>
                  <Link to={item.to} onClick={closeMobileSidebar}>
                    <item.icon />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
                {item.section === 'seguimientos' && openFollowUps > 0 && (
                  <SidebarMenuBadge>
                    {openFollowUps}
                    <span className='sr-only'> abiertos</span>
                  </SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </>
  )
}
