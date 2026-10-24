import { buildSessionPayload, stimulationSessionFormSchema } from '@/modules/stimulationSession/schema'
import { describe, expect, it } from 'vitest'

const base = {
  session_date: '2026-08-01',
  practitioner_id: 'practitioner-1',
  movements: [] as { body_zone_id: string; massage_movement_id: string }[],
  relaxation_zones: [] as { body_zone_id: string }[],
}

describe('stimulationSessionFormSchema — subject XOR (REQ-SS-002)', () => {
  it('accepts an individual session with patient_id', () => {
    const result = stimulationSessionFormSchema.safeParse({ ...base, subject_type: 'patient', patient_id: 'patient-1' })
    expect(result.success).toBe(true)
  })

  it('accepts a group session with stimulation_group_id', () => {
    const result = stimulationSessionFormSchema.safeParse({
      ...base,
      subject_type: 'group',
      stimulation_group_id: 'group-1',
    })
    expect(result.success).toBe(true)
  })

  it('rejects a patient subject_type with no patient_id selected', () => {
    const result = stimulationSessionFormSchema.safeParse({ ...base, subject_type: 'patient' })
    expect(result.success).toBe(false)
  })

  it('rejects a group subject_type with no stimulation_group_id selected', () => {
    const result = stimulationSessionFormSchema.safeParse({ ...base, subject_type: 'group' })
    expect(result.success).toBe(false)
  })
})

describe('stimulationSessionFormSchema — movements/relaxation_zones arrays (REQ-SS-003)', () => {
  const withPatient = { ...base, subject_type: 'patient' as const, patient_id: 'patient-1' }

  it('accepts distinct movement pairs', () => {
    const result = stimulationSessionFormSchema.safeParse({
      ...withPatient,
      movements: [
        { body_zone_id: 'zone-a', massage_movement_id: 'move-a' },
        { body_zone_id: 'zone-a', massage_movement_id: 'move-b' },
      ],
    })
    expect(result.success).toBe(true)
  })

  it('rejects a duplicate movement pair', () => {
    const result = stimulationSessionFormSchema.safeParse({
      ...withPatient,
      movements: [
        { body_zone_id: 'zone-a', massage_movement_id: 'move-a' },
        { body_zone_id: 'zone-a', massage_movement_id: 'move-a' },
      ],
    })
    expect(result.success).toBe(false)
  })

  it('rejects a duplicate relaxation zone', () => {
    const result = stimulationSessionFormSchema.safeParse({
      ...withPatient,
      relaxation_zones: [{ body_zone_id: 'zone-a' }, { body_zone_id: 'zone-a' }],
    })
    expect(result.success).toBe(false)
  })
})

describe('buildSessionPayload', () => {
  it('sends only patient_id for an individual session and omits blank optionals', () => {
    const payload = buildSessionPayload({
      ...base,
      subject_type: 'patient',
      patient_id: 'patient-1',
      stimulation_group_id: '',
      integration_material: '',
    })
    expect(payload.patient_id).toBe('patient-1')
    expect(payload).not.toHaveProperty('stimulation_group_id')
    expect(payload).not.toHaveProperty('integration_material')
  })

  it('sends only stimulation_group_id for a group session', () => {
    const payload = buildSessionPayload({
      ...base,
      subject_type: 'group',
      stimulation_group_id: 'group-1',
      patient_id: '',
    })
    expect(payload.stimulation_group_id).toBe('group-1')
    expect(payload).not.toHaveProperty('patient_id')
  })
})
