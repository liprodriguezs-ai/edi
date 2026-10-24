import { describe, expect, it } from 'vitest'

import {
  isRecordSection,
  recordNavGroups,
  recordSectionLabel,
  visibleRecordNavGroups,
} from '@/modules/patient/recordSections'

describe('recordNavGroups', () => {
  it('groups the record options like the legacy menu and links each one to its ?tab=', () => {
    const groups = recordNavGroups('p-1')

    expect(groups.map((group) => group.label)).toEqual(['Expediente', 'Evaluaciones', 'Atención'])
    expect(groups.flatMap((group) => group.items.map((item) => [item.label, item.to]))).toEqual([
      ['Resumen', '/patient/p-1'],
      ['Datos y cuidadores', '/patient/p-1?tab=datos'],
      ['Antecedentes perinatales', '/patient/p-1?tab=perinatales'],
      ['Prueba EDI', '/patient/p-1?tab=pruebas'],
      ['Prueba EDI a elección', '/patient/p-1?tab=pruebas&nueva=eleccion'],
      ['Estado nutricional', '/patient/p-1?tab=nutricion'],
      ['Citas', '/patient/p-1?tab=citas'],
      ['Seguimientos', '/patient/p-1?tab=seguimientos'],
      ['Visitas', '/patient/p-1?tab=visitas'],
    ])
  })
})

describe('visibleRecordNavGroups', () => {
  it('drops the options the user cannot open and the groups left empty', () => {
    const groups = visibleRecordNavGroups(recordNavGroups('p-1'), (permission) => permission === 'read.screening')

    expect(groups.map((group) => group.label)).toEqual(['Expediente', 'Evaluaciones', 'Atención'])
    expect(groups[1].items.map((item) => item.label)).toEqual(['Prueba EDI'])
    expect(groups[2].items.map((item) => item.label)).toEqual(['Visitas'])
  })
})

describe('record sections', () => {
  it('accepts the existing ?tab= values plus the new perinatales section', () => {
    for (const tab of ['resumen', 'pruebas', 'citas', 'seguimientos', 'visitas', 'nutricion', 'datos', 'perinatales']) {
      expect(isRecordSection(tab)).toBe(true)
    }
    expect(isRecordSection('otra')).toBe(false)
    expect(isRecordSection(null)).toBe(false)
  })

  it('names each section with the menu label', () => {
    expect(recordSectionLabel('nutricion')).toBe('Estado nutricional')
    expect(recordSectionLabel('resumen')).toBe('Resumen')
  })
})
