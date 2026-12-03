import type { ReactNode } from 'react'

import { RowLink } from '@/shared/components/atoms/RowLink'
import { usePermissions } from '@/shared/hooks/usePermissions'

/** A patient's name that opens the record; plain text without access to it. */
export function PatientRecordLink({
  patientId,
  children,
}: {
  patientId: string | null | undefined
  children: ReactNode
}) {
  const canRead = usePermissions('read.patient')
  return patientId && canRead ? <RowLink to={`/patient/${patientId}`}>{children}</RowLink> : <>{children}</>
}
