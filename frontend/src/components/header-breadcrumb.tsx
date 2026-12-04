import { Fragment } from 'react'
import { Link, useLocation } from 'react-router-dom'

import { usePatient } from '@/modules/patient/hooks/usePatientRecord'
import { useRecordRoute } from '@/modules/patient/recordContext'
import { useRecordOrigin } from '@/modules/patient/recordOrigin'
import { recordSectionLabel, recordSectionUrl } from '@/modules/patient/recordSections'
import { patientFullName } from '@/modules/patient/schema'

interface Crumb {
  label: string
  /** Missing on the open screen. */
  to?: string
  state?: unknown
}

const REPORT_LABELS: Record<string, string> = {
  'edi-concentrate': 'Concentrado EDI',
  nominal: 'Listado nominal',
  general: 'Reporte general',
  scheduled: 'Reporte programado',
  indicators: 'Indicadores',
}

/** In a record: where it was opened from, the patient and the section. Elsewhere: the module. */
function useCrumbs(sectionLabel: string): Crumb[] {
  const { pathname } = useLocation()
  const route = useRecordRoute()
  const origin = useRecordOrigin()
  const { data: patient } = usePatient(route?.patientId ?? '')

  if (route) {
    const originCrumb: Crumb = { label: origin.name, to: origin.to, state: origin.state }
    if (!route.patientId || !patient) return [originCrumb, { label: recordSectionLabel(route.section) }]
    const onTest = pathname.startsWith('/screening/')
    return [
      originCrumb,
      { label: patientFullName(patient), to: recordSectionUrl(route.patientId, 'resumen') },
      {
        label: recordSectionLabel(route.section),
        to: onTest ? recordSectionUrl(route.patientId, route.section) : undefined,
      },
    ]
  }

  const [module, child] = pathname.split('/').filter(Boolean)
  if (module === 'reports') return [{ label: sectionLabel }, { label: REPORT_LABELS[child] ?? '' }].filter((c) => c.label)
  return [{ label: sectionLabel, to: child ? `/${module}` : undefined }]
}

export function HeaderBreadcrumb({ sectionLabel }: { sectionLabel: string }) {
  const crumbs = useCrumbs(sectionLabel)

  return crumbs.map((crumb, index) => {
    const isLast = index === crumbs.length - 1
    // Phones only fit the last step; the record has its own bar there.
    const visibility = isLast ? '' : 'hidden md:inline'
    const tone = isLast ? 'font-semibold text-foreground' : ''
    return (
      <Fragment key={`${index}-${crumb.label}`}>
        {crumb.to ? (
          <Link
            to={crumb.to}
            state={crumb.state}
            className={`${visibility} ${tone} max-w-56 min-w-0 truncate hover:text-foreground hover:underline`}
          >
            {crumb.label}
          </Link>
        ) : (
          <span
            className={`${visibility} ${tone} min-w-0 truncate`}
            aria-current={isLast ? 'page' : undefined}
          >
            {crumb.label}
          </span>
        )}
        {!isLast && <span className='hidden text-[var(--ink-4)] md:inline'>/</span>}
      </Fragment>
    )
  })
}
