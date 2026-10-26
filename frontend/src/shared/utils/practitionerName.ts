/** Anything that carries a practitioner's user (catalog option, appointment, visit...). */
export interface PractitionerLike {
  name?: string | null
  user?: { name?: string | null; full_name?: string | null } | null
}

/**
 * How a practitioner is named everywhere: the user's full name. Several staff
 * share a first name, so "Mariana" alone was ambiguous on the agenda columns.
 */
export function practitionerName(
  practitioner: PractitionerLike | null | undefined,
  fallback = ''
): string {
  return practitioner?.user?.full_name || practitioner?.user?.name || practitioner?.name || fallback
}
