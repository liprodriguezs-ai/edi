import type { ApplyMode } from '@/modules/screening/components/ApplyModeFields'
import type { IScreening } from '@/modules/screening/schema'
import { applyUrl, resolveScreeningStart, screeningUrl } from '@/modules/screening/utils/screeningStart'
import { ApiError, formatApiErrorMessage } from '@/shared/api/apiClient'
import { sessionStore } from '@/shared/auth/sessionStore'
import { useTenantTimeZone } from '@/shared/hooks/useTenantTimeZone'
import { toast } from '@/shared/hooks/useToast'
import { tenantToday } from '@/shared/utils/tenantTime'
import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from 'zustand'

interface StartOptions {
  /** Group picked for a "Prueba EDI a elección". */
  ageGroupId?: string
  /** The user already confirmed a second test today. */
  allowSecond?: boolean
}

/** A start held back because today already has a closed test. */
interface HeldStart {
  screening: IScreening
  mode: ApplyMode
  options: StartOptions
}

/**
 * Starts a Prueba EDI for the patient without a dialog: straight into the
 * capture, by age or with the group picked for "a elección".
 * Only when the user has no practitioner profile of their own (and today has
 * no visit to reuse) it hands over `needsDialogMode`, so the caller opens the
 * "Nueva Prueba EDI" dialog to ask who applies it.
 * When today already has a closed test it holds the start in `sameDay`
 * until the user opens that test or confirms another one.
 */
export function useStartScreening(patientId: string) {
  const navigate = useNavigate()
  const timeZone = useTenantTimeZone()
  const userId = useStore(sessionStore, (state) => state.profile?.user?.id)
  const [isStarting, setIsStarting] = useState(false)
  const [needsDialogMode, setNeedsDialogMode] = useState<ApplyMode | null>(null)
  const [sameDay, setSameDay] = useState<HeldStart | null>(null)
  const inFlightRef = useRef(false)

  const start = useCallback(
    async (mode: ApplyMode, options: StartOptions = {}) => {
      if (inFlightRef.current || !patientId) return
      inFlightRef.current = true
      setIsStarting(true)
      try {
        const result = await resolveScreeningStart({
          patientId,
          today: tenantToday(timeZone),
          userId,
          allowSecond: options.allowSecond,
        })
        if (result.kind === 'closed-today') {
          setSameDay({ screening: result.screening, mode, options })
          return
        }
        if (result.kind === 'needs-practitioner') {
          setNeedsDialogMode(mode)
          return
        }
        if (result.kind === 'continue') {
          toast.info(
            options.ageGroupId
              ? 'Este paciente ya tiene una Prueba EDI empezada hoy: se abrió esa captura y no se aplicó el grupo que elegiste.'
              : 'Este paciente ya tiene una Prueba EDI empezada hoy: se abrió esa captura.'
          )
        }
        const target =
          result.kind === 'continue' ? `/screening/${result.screeningId}/apply` : applyUrl(result.visitId, options.ageGroupId)
        navigate(target)
      } catch (err) {
        if (err instanceof ApiError) {
          const { title, description } = formatApiErrorMessage(err)
          toast.error(title, description)
        } else {
          toast.error('No se pudo empezar la Prueba EDI')
        }
      } finally {
        inFlightRef.current = false
        setIsStarting(false)
      }
    },
    [patientId, timeZone, userId, navigate]
  )

  const closeDialog = useCallback(() => setNeedsDialogMode(null), [])

  const openSameDay = useCallback(() => {
    if (!sameDay) return
    setSameDay(null)
    navigate(screeningUrl(sameDay.screening))
  }, [sameDay, navigate])

  const applyAnother = useCallback(() => {
    if (!sameDay) return
    setSameDay(null)
    void start(sameDay.mode, { ...sameDay.options, allowSecond: true })
  }, [sameDay, start])

  const dismissSameDay = useCallback(() => setSameDay(null), [])

  return {
    start,
    isStarting,
    needsDialogMode,
    closeDialog,
    sameDayScreening: sameDay?.screening ?? null,
    openSameDay,
    applyAnother,
    dismissSameDay,
  }
}
