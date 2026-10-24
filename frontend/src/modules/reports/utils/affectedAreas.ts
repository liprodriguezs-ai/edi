import type { IIndicatorAreaBreakdown } from '@/modules/reports/schema'

export interface IAffectedAreaRow {
  label: string
  'amarillo+rojo': number
  [key: string]: number | string
}

/**
 * Rows for the "Áreas más afectadas" chart: yellow + red screenings per area,
 * most affected first. Unknown area codes keep their code as label.
 */
export function toAffectedAreaRows(
  areas: IIndicatorAreaBreakdown,
  names: Record<string, string>,
): IAffectedAreaRow[] {
  return Object.entries(areas)
    .map(([code, colors]) => ({
      label: names[code] ?? code,
      'amarillo+rojo': colors.yellow + colors.red,
    }))
    .sort((a, b) => b['amarillo+rojo'] - a['amarillo+rojo'])
}
