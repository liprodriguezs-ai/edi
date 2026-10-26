import { Calendar } from '@/components/ui/calendar'
import { render, screen } from '@testing-library/react'
import { es } from 'date-fns/locale'
import { describe, expect, it } from 'vitest'

describe('Calendar', () => {
  // The month dropdown followed the BROWSER language: an English browser read
  // "Jan … Dec" next to Spanish weekday names.
  it('names the months in Spanish whatever the browser language', () => {
    render(<Calendar mode='single' captionLayout='dropdown' locale={es} defaultMonth={new Date(2026, 9, 1)} />)

    const months = screen.getAllByRole('combobox')[0]
    const names = [...(months as HTMLSelectElement).options].map((option) => option.textContent)
    expect(names).toContain('ene')
    expect(names).toContain('oct')
    expect(names).not.toContain('Jan')
  })
})
