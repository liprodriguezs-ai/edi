/**
 * Tests del helper PURO que agrupa los subItems de un item colapsable del sidebar
 * (ej. "Catálogos") por módulo dueño (`group`). Cubre: agrupación + orden alfabético
 * con 2+ grupos distintos, "sin agrupación" (null) con 0-1 grupo distinto, e items
 * sin `group` cayendo en el bloque final "Otros".
 */
import { describe, expect, it } from 'vitest'
import type { NavSubItem } from '@/shared/hooks/useFilteredNavItems'
import { groupNavSubItems } from './groupNavSubItems'

function makeSubItem(title: string, group?: string): NavSubItem {
  return { title, url: `/${title.toLowerCase().replace(/\s+/g, '-')}`, group }
}

describe('groupNavSubItems — múltiples grupos', () => {
  it('agrupa por group y ordena grupos e items alfabéticamente (es)', () => {
    const subItems: NavSubItem[] = [
      makeSubItem('Dinámicas', 'Estimulación'),
      makeSubItem('Especialidades de Referencia', 'Seguimiento'),
      makeSubItem('Reactivos', 'Prueba EDI'),
      makeSubItem('Tipos de Grupo', 'Estimulación'),
      makeSubItem('Grupos de Edad', 'Prueba EDI'),
      makeSubItem('Tipos de Seguimiento', 'Seguimiento'),
    ]

    const result = groupNavSubItems(subItems)

    expect(result).not.toBeNull()
    expect(result?.map((block) => block.label)).toEqual(['Estimulación', 'Prueba EDI', 'Seguimiento'])
    expect(result?.find((block) => block.label === 'Prueba EDI')?.items.map((i) => i.title)).toEqual([
      'Grupos de Edad',
      'Reactivos',
    ])
    expect(
      result?.find((block) => block.label === 'Estimulación')?.items.map((i) => i.title)
    ).toEqual(['Dinámicas', 'Tipos de Grupo'])
    expect(result?.find((block) => block.label === 'Seguimiento')?.items.map((i) => i.title)).toEqual(
      ['Especialidades de Referencia', 'Tipos de Seguimiento']
    )
  })

  it('pone los items sin group en un bloque final "Otros", tras los grupos ordenados', () => {
    const subItems: NavSubItem[] = [
      makeSubItem('Zeta sin grupo'),
      makeSubItem('Tipos de Grupo', 'Estimulación'),
      makeSubItem('Reactivos', 'Prueba EDI'),
      makeSubItem('Alfa sin grupo'),
    ]

    const result = groupNavSubItems(subItems)

    expect(result).not.toBeNull()
    expect(result?.map((block) => block.label)).toEqual(['Estimulación', 'Prueba EDI', 'Otros'])
    expect(result?.at(-1)?.items.map((i) => i.title)).toEqual(['Alfa sin grupo', 'Zeta sin grupo'])
  })

  it('fusiona los items sin group dentro de un grupo real "Otros" sin duplicar la etiqueta', () => {
    const subItems: NavSubItem[] = [
      makeSubItem('Zeta sin grupo'),
      makeSubItem('Catálogo misceláneo', 'Otros'),
      makeSubItem('Reactivos', 'Prueba EDI'),
    ]

    const result = groupNavSubItems(subItems)

    expect(result).not.toBeNull()
    expect(result?.map((block) => block.label)).toEqual(['Otros', 'Prueba EDI'])
    expect(result?.find((block) => block.label === 'Otros')?.items.map((i) => i.title)).toEqual([
      'Catálogo misceláneo',
      'Zeta sin grupo',
    ])
  })

  it('normaliza con trim los valores de group para no partir un módulo en dos bloques', () => {
    const subItems: NavSubItem[] = [
      makeSubItem('Reactivos', ' Prueba EDI'),
      makeSubItem('Grupos de Edad', 'Prueba EDI '),
      makeSubItem('Tipos de Grupo', 'Estimulación'),
    ]

    const result = groupNavSubItems(subItems)

    expect(result).not.toBeNull()
    expect(result?.map((block) => block.label)).toEqual(['Estimulación', 'Prueba EDI'])
    expect(result?.find((block) => block.label === 'Prueba EDI')?.items.map((i) => i.title)).toEqual([
      'Grupos de Edad',
      'Reactivos',
    ])
  })
})

describe('groupNavSubItems — sin agrupación (0 o 1 grupo distinto)', () => {
  it('devuelve null cuando ningún subItem tiene group', () => {
    const subItems: NavSubItem[] = [makeSubItem('Pacientes'), makeSubItem('Tutores')]

    expect(groupNavSubItems(subItems)).toBeNull()
  })

  it('devuelve null cuando todos los subItems comparten el mismo group', () => {
    const subItems: NavSubItem[] = [
      makeSubItem('Pacientes', 'Organización'),
      makeSubItem('Tutores', 'Organización'),
    ]

    expect(groupNavSubItems(subItems)).toBeNull()
  })

  it('devuelve null cuando solo hay un valor de group distinto mezclado con items sin group', () => {
    const subItems: NavSubItem[] = [
      makeSubItem('Pacientes', 'Organización'),
      makeSubItem('Tutores'),
    ]

    expect(groupNavSubItems(subItems)).toBeNull()
  })

  it('ignora valores de group vacíos o solo espacios como si no tuvieran group', () => {
    const subItems: NavSubItem[] = [makeSubItem('Pacientes', ''), makeSubItem('Tutores', '   ')]

    expect(groupNavSubItems(subItems)).toBeNull()
  })
})
