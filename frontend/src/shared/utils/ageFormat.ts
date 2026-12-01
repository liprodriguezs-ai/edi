import { Temporal } from 'temporal-polyfill'

function unit(value: number, singular: string, plural: string): string {
  return `${value} ${value === 1 ? singular : plural}`
}

/**
 * "4 años 11 meses 15 días" — calendar years, months and days, zero units
 * omitted ("6 meses", "0 días"). The ONE wording of an age in the app, the
 * mirror of the backend `AgeLabel` (QA 2026-10-25 D9).
 */
export function formatAgeParts(years: number, months: number, days: number): string {
  const parts = [
    years > 0 ? unit(years, 'año', 'años') : null,
    months > 0 ? unit(months, 'mes', 'meses') : null,
    days > 0 ? unit(days, 'día', 'días') : null,
  ].filter(Boolean)
  return parts.length === 0 ? '0 días' : parts.join(' ')
}

/** Same wording from completed months plus days ("15 meses 3 días" → "1 año 3 meses 3 días"). */
export function formatMonthsAndDays(months: number, days: number): string {
  if (days < 0) return `${days} días`
  return formatAgeParts(Math.floor(months / 12), months % 12, days)
}

/**
 * Calendar age of someone born on `birthDate` at `onDate` (civil `YYYY-MM-DD`).
 * `offsetDays` moves the birth date forward for a corrected age (the weeks of
 * prematurity); a date before it reads in days only ("-12 días").
 */
export function formatCivilAge(birthDate: string, onDate: string, offsetDays = 0): string {
  const from = Temporal.PlainDate.from(birthDate).add({ days: offsetDays })
  const to = Temporal.PlainDate.from(onDate)
  if (Temporal.PlainDate.compare(to, from) < 0) {
    return `-${from.since(to, { largestUnit: 'days' }).days} días`
  }
  const age = from.until(to, { largestUnit: 'years' })
  return formatAgeParts(age.years, age.months, age.days)
}
