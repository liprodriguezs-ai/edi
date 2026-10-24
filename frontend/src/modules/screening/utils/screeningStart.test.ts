import { applyUrl, resolveScreeningStart } from '@/modules/screening/utils/screeningStart'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/modules/visit/services/VisitResource', () => ({
  VisitResource: { search: vi.fn(), create: vi.fn() },
}))
vi.mock('@/modules/screening/services/ScreeningResource', () => ({
  ScreeningResource: { findByVisitId: vi.fn() },
}))
vi.mock('@/shared/api/apiClient', () => ({ apiClient: { post: vi.fn() } }))

import { ScreeningResource } from '@/modules/screening/services/ScreeningResource'
import { VisitResource } from '@/modules/visit/services/VisitResource'
import { apiClient } from '@/shared/api/apiClient'

const TODAY = '2026-10-22'
const params = { patientId: 'p-1', today: TODAY, userId: 'u-1' }

function visitsResponse(visits: Array<{ id: string; visit_date: string }>) {
  return { data: visits } as unknown as Awaited<ReturnType<typeof VisitResource.search>>
}

function practitioners(items: Array<{ id: string; user_id: string }>) {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { data: { practitioner_profile: items } } })
}

describe('resolveScreeningStart', () => {
  beforeEach(() => {
    vi.mocked(VisitResource.search).mockReset()
    vi.mocked(VisitResource.create).mockReset()
    vi.mocked(ScreeningResource.findByVisitId).mockReset()
    vi.mocked(apiClient.post).mockReset()
  })

  it('continues the test already started today', async () => {
    vi.mocked(VisitResource.search).mockResolvedValue(visitsResponse([{ id: 'v-1', visit_date: TODAY }]))
    vi.mocked(ScreeningResource.findByVisitId).mockResolvedValue({
      id: 's-1',
      screening_status: { key: 'draft' },
    } as never)

    await expect(resolveScreeningStart(params)).resolves.toEqual({ kind: 'continue', screeningId: 's-1' })
    expect(VisitResource.create).not.toHaveBeenCalled()
  })

  it("reuses today's visit that has no test yet", async () => {
    vi.mocked(VisitResource.search).mockResolvedValue(
      visitsResponse([
        { id: 'v-1', visit_date: TODAY },
        { id: 'v-0', visit_date: '2026-10-01' },
      ])
    )
    vi.mocked(ScreeningResource.findByVisitId).mockResolvedValue(null)

    await expect(resolveScreeningStart(params)).resolves.toEqual({ kind: 'apply', visitId: 'v-1' })
    expect(VisitResource.create).not.toHaveBeenCalled()
  })

  it("creates today's visit with the user's own practitioner profile", async () => {
    vi.mocked(VisitResource.search).mockResolvedValue(visitsResponse([]))
    practitioners([
      { id: 'pr-other', user_id: 'u-2' },
      { id: 'pr-own', user_id: 'u-1' },
    ])
    vi.mocked(VisitResource.create).mockResolvedValue({ id: 'v-new' } as never)

    await expect(resolveScreeningStart(params)).resolves.toEqual({ kind: 'apply', visitId: 'v-new' })
    expect(VisitResource.create).toHaveBeenCalledWith({
      patient_id: 'p-1',
      practitioner_id: 'pr-own',
      physical_receipt_number: '',
      visit_date: TODAY,
    })
  })

  it('asks who applies it when the user has no practitioner profile', async () => {
    vi.mocked(VisitResource.search).mockResolvedValue(visitsResponse([]))
    practitioners([{ id: 'pr-other', user_id: 'u-2' }])

    await expect(resolveScreeningStart(params)).resolves.toEqual({ kind: 'needs-practitioner' })
    expect(VisitResource.create).not.toHaveBeenCalled()
  })
})

describe('applyUrl', () => {
  it('carries a chosen group as ?grupo=', () => {
    expect(applyUrl('v-1')).toBe('/screening/apply/v-1')
    expect(applyUrl('v-1', 'g-10')).toBe('/screening/apply/v-1?grupo=g-10')
  })
})
