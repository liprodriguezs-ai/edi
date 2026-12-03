import { ChevronLeft, Menu } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { useSidebar } from '@/components/ui/sidebar'
import { useRecordRoute } from '@/modules/patient/recordContext'
import { useRecordOrigin } from '@/modules/patient/recordOrigin'
import { recordSectionLabel } from '@/modules/patient/recordSections'

/** Phones: the record's way back and its menu, always in view (elsewhere they are in the sidebar). */
export function RecordMobileBar() {
  const route = useRecordRoute()
  const origin = useRecordOrigin()
  const { setOpenMobile } = useSidebar()
  if (!route) return null

  return (
    <div className='flex items-center justify-between gap-2 border-b border-border bg-card px-3 md:hidden'>
      <Link
        to={origin.to}
        state={origin.state}
        className='flex min-h-11 min-w-0 items-center gap-1 text-sm font-semibold text-primary'
      >
        <ChevronLeft className='size-4 flex-none' aria-hidden />
        <span className='truncate'>{origin.label}</span>
      </Link>
      <Button
        variant='ghost'
        className='min-h-11 flex-none'
        onClick={() => setOpenMobile(true)}
        aria-label={`Cambiar sección. Abierta: ${recordSectionLabel(route.section)}`}
      >
        <Menu className='size-4' aria-hidden />
        Secciones
      </Button>
    </div>
  )
}
