import { ScheduledReportFilePage } from '@/modules/reports/ScheduledReportFilePage'
import { downloadScheduledReport } from '@/modules/reports/services/scheduledReportFile'
import { ApiError } from '@/shared/api/apiClient'
import { saveBlob } from '@/shared/utils/saveBlob'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/modules/reports/services/scheduledReportFile', () => ({ downloadScheduledReport: vi.fn() }))
vi.mock('@/shared/utils/saveBlob', () => ({ saveBlob: vi.fn() }))
vi.mock('@/shared/hooks/useToast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/reports/scheduled/r-1/mes.xlsx']}>
      <Routes>
        <Route path='/reports/scheduled/:id/:file' element={<ScheduledReportFilePage />} />
      </Routes>
    </MemoryRouter>
  )

describe('ScheduledReportFilePage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('downloads the file', async () => {
    const blob = new Blob(['x'])
    vi.mocked(downloadScheduledReport).mockResolvedValue(blob)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Descargar Excel' }))
    await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(blob, 'mes.xlsx'))
    expect(downloadScheduledReport).toHaveBeenCalledWith('r-1', 'mes.xlsx')
  })

  it("says so when the file is someone else's or is gone", async () => {
    vi.mocked(downloadScheduledReport).mockRejectedValue(new ApiError('x', 404))
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Descargar Excel' }))
    expect(await screen.findByText('No se encontró el reporte')).toBeInTheDocument()
  })
})
