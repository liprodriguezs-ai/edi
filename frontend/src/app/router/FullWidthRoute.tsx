import { useLayoutContext } from '@/app/layout/useLayoutContext'
import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'

/**
 * Lets its child routes use the whole screen width instead of the default
 * centered column. Reports use it: their tables have many columns.
 */
export function FullWidthRoute() {
  const { setFullWidth } = useLayoutContext()

  useEffect(() => {
    setFullWidth(true)
    return () => setFullWidth(false)
  }, [setFullWidth])

  return <Outlet />
}
