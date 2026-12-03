import { SidebarProvider } from '@/components/ui/sidebar'
import { PatientRecordNav } from '@/modules/patient/components/PatientRecordNav'
import { resolveRecordRoute, type RecordRoute } from '@/modules/patient/recordContext'
import type { IPatient } from '@/modules/patient/schema'
import { useCommandPalette } from '@/shared/store/commandPaletteStore'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

const PATIENT = {
  id: 'p-1',
  first_name: 'María Fernanda',
  last_name_paternal: 'López',
  last_name_maternal: 'Ruiz',
  birth_date: '2025-08-03',
  sex: { id: 's', name: 'Femenino' },
} as unknown as IPatient

const FOLLOW_UPS = ['pending', 'in_progress', 'completed'].map((key) => ({
  follow_up_status: { key },
}))

vi.mock('@/modules/patient/hooks/usePatientRecord', () => ({
  usePatient: () => ({ data: PATIENT, isLoading: false }),
  usePatientFollowUps: () => ({ data: FOLLOW_UPS }),
}))

vi.mock('@/modules/patient/hooks/usePatientCorrectedAge', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/patient/hooks/usePatientCorrectedAge')>()),
  usePatientCorrectedAge: () => null,
}))

vi.mock('@/shared/hooks/usePermissions', () => ({
  usePermissions: () => true,
  useMultiplePermissions: (map: Record<string, string>) =>
    Object.fromEntries(Object.keys(map).map((key) => [key, true])),
}))

vi.mock('@/shared/hooks/useTenantTimeZone', () => ({ useTenantTimeZone: () => 'America/Mexico_City' }))

vi.mock('@/shared/utils/tenantTime', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/utils/tenantTime')>()
  return { ...actual, tenantToday: () => '2026-10-22' }
})

function renderNav(url: string, route?: RecordRoute) {
  const [pathname, search = ''] = url.split('?')
  const resolved = route ?? resolveRecordRoute(pathname, search ? `?${search}` : '')
  if (!resolved) throw new Error(`${url} is not a record screen`)
  render(
    <MemoryRouter initialEntries={[url]}>
      <SidebarProvider>
        <PatientRecordNav route={resolved} />
      </SidebarProvider>
    </MemoryRouter>
  )
}

describe('PatientRecordNav', () => {
  it('shows the patient (name, then age and sex) and the record options below', () => {
    renderNav('/patient/p-1')

    expect(screen.getByText('María Fernanda López Ruiz')).toBeInTheDocument()
    expect(screen.getByText('1 año 2 meses 19 días · Femenino')).toBeInTheDocument()
    expect(screen.getByText('ML')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a pacientes' })).toHaveAttribute('href', '/patient')
    expect(screen.getByRole('link', { name: 'Estado nutricional' })).toHaveAttribute(
      'href',
      '/patient/p-1?tab=nutricion'
    )
    expect(screen.getByRole('link', { name: 'Prueba EDI a elección' })).toHaveAttribute(
      'href',
      '/patient/p-1?tab=pruebas&nueva=eleccion'
    )
  })

  it('counts the open follow-ups and opens the search to change patient', () => {
    renderNav('/patient/p-1')

    expect(screen.getByText('2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar de paciente' }))
    expect(useCommandPalette.getState().open).toBe(true)
  })

  it('marks the open section as active', () => {
    renderNav('/patient/p-1?tab=nutricion')

    expect(screen.getByRole('link', { name: 'Estado nutricional' })).toHaveAttribute('data-active', 'true')
    expect(screen.getByRole('link', { name: 'Resumen' })).toHaveAttribute('data-active', 'false')
  })

  it('keeps Resumen active when no ?tab= is given', () => {
    renderNav('/patient/p-1')

    expect(screen.getByRole('link', { name: 'Resumen' })).toHaveAttribute('data-active', 'true')
  })

  it('marks Prueba EDI as active on a screening screen of the record', () => {
    renderNav('/screening/s-1/apply', { patientId: 'p-1', section: 'pruebas', isChosenTestOpen: false })

    expect(screen.getByRole('link', { name: 'Prueba EDI' })).toHaveAttribute('data-active', 'true')
    expect(screen.getByRole('link', { name: 'Prueba EDI a elección' })).toHaveAttribute('data-active', 'false')
  })

  it('keeps the way back and holds the options while the patient is not known yet', () => {
    renderNav('/screening/s-1', { patientId: null, section: 'pruebas', isChosenTestOpen: false })

    expect(screen.getByRole('link', { name: 'Volver a pacientes' })).toHaveAttribute('href', '/patient')
    expect(screen.queryByRole('link', { name: 'Prueba EDI' })).not.toBeInTheDocument()
  })
})
