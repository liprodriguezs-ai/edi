import { RiskFactorSection } from '@/modules/screening/components/RiskFactorSection'
import type { IBankRiskFactor } from '@/modules/screening/schema'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

function derived(id: string, question: string, sourceField: string, value: number, isPresent: boolean): IBankRiskFactor {
  return {
    risk_factor_id: id,
    question,
    locked: true,
    locked_reason: { auto_derivation_key: id, source_field: sourceField, value, is_present: isPresent },
  } as IBankRiskFactor
}

describe('RiskFactorSection', () => {
  it('shows the answer the system derived, not only a lock', () => {
    render(
      <RiskFactorSection
        riskFactors={[
          derived('rf-ga', 'Gestación menor a 34 semanas.', 'gestational_age_weeks', 32, true),
          derived('rf-bw', 'Peso del niño al nacer igual o menor a 1500 g.', 'birth_weight_grams', 1650, false),
        ]}
        answers={{}}
        onChange={vi.fn()}
      />
    )

    expect(screen.getByLabelText('Respuesta derivada: Sí')).toBeInTheDocument()
    expect(screen.getByLabelText('Respuesta derivada: No')).toBeInTheDocument()
    expect(screen.getByText(/edad gestacional: 32 semanas/)).toBeInTheDocument()
  })

  it('shows the record datum beside a manual factor without answering it', () => {
    const manual = {
      risk_factor_id: 'rf-prenatal',
      code: 'FRB1',
      question: 'Asistencia a dos o menos consultas prenatales.',
      locked: false,
      locked_reason: null,
      record_hint: { source_field: 'prenatal_visit_count', value: 1 },
    } satisfies IBankRiskFactor
    render(<RiskFactorSection riskFactors={[manual]} answers={{}} onChange={vi.fn()} />)

    expect(screen.getByText('Expediente: 1 consulta prenatal')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Sí' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'No' })).not.toBeChecked()
  })
})
