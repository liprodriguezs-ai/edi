import type { Filter } from '@/shared/interfaces/list.types'

/** Selected ids of a list filter on `field`; empty when it is not applied. */
export function filterValues(filters: Filter[] | undefined, field: string): string[] {
  const value: unknown = filters?.find((filter) => filter.field === field)?.value
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}
