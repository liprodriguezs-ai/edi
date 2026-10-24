import { IndicatorResource } from '@/modules/reports/services/IndicatorResource'
import { useQuery } from '@tanstack/react-query'

interface IndicatorFilterParams {
  period?: string
}

/** REQ-RPT-004 — KPI cards + color/situation breakdowns for one period. */
export function useIndicatorSummary({ period }: IndicatorFilterParams) {
  return useQuery({
    queryKey: ['reports', 'indicators', 'summary', period],
    queryFn: () => IndicatorResource.summary({ period }),
  })
}

/** REQ-RPT-004 — trailing monthly trend. */
export function useIndicatorMonthlySeries(months: number) {
  return useQuery({
    queryKey: ['reports', 'indicators', 'monthly-series', months],
    queryFn: () => IndicatorResource.monthlySeries({ months }),
  })
}

/** REQ-RPT-004 — most-affected areas for one period. */
export function useIndicatorAreaBreakdown({ period }: IndicatorFilterParams) {
  return useQuery({
    queryKey: ['reports', 'indicators', 'area-breakdown', period],
    queryFn: () => IndicatorResource.areaBreakdown({ period }),
  })
}

/** REQ-RPT-005 — EDI concentrate matrix (period × center). */
export function useIndicatorConcentrate(from: string, to: string) {
  return useQuery({
    queryKey: ['reports', 'indicators', 'concentrate', from, to],
    queryFn: () => IndicatorResource.concentrate({ from, to }),
  })
}
