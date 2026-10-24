import { queryClient } from '@/shared/api/queryClient'
import {
  fetchSessionProfile,
  impersonateRequest,
  stopImpersonationRequest,
} from '@/shared/auth/authService'
import { IMPERSONATION_EXIT_PATH } from '@/shared/auth/impersonation'
import { sessionStore } from '@/shared/auth/sessionStore'
import { useTenantContextStore } from '@/shared/store/tenantContextStore'
import { useCallback } from 'react'
import { useStore } from 'zustand'

/** Recarga completa hacia el listado: restaura la sesión del super admin. */
function returnToAdminSession(): void {
  queryClient.clear()
  window.location.href = IMPERSONATION_EXIT_PATH
}

/** Revoca el token de impersonación y vuelve a la sesión del super admin. */
export async function stopImpersonation(): Promise<void> {
  try {
    await stopImpersonationRequest()
  } catch {
    // El token pudo haber expirado: la recarga vuelve igual a la sesión del admin.
  }
  returnToAdminSession()
}

/**
 * Impersonación del super admin ("iniciar sesión como").
 *
 * `start` cambia la sesión en memoria al usuario elegido; `stop` revoca ese
 * token y recarga, con lo que la cookie de refresh devuelve al super admin.
 */
export function useImpersonation() {
  const impersonator = useStore(sessionStore, (state) => state.profile?.impersonator ?? null)

  const start = useCallback(async (userId: string) => {
    const { access_token } = await impersonateRequest(userId)

    queryClient.clear()
    // El contexto de organización elegido por el super admin no aplica al usuario.
    useTenantContextStore.getState().clearTenant()
    sessionStore.getState().setTokens({ token: access_token })

    try {
      const profile = await fetchSessionProfile()
      sessionStore.getState().setProfile(profile)
    } catch (error) {
      returnToAdminSession()
      throw error
    }
  }, [])

  return { impersonator, isImpersonating: impersonator !== null, start, stop: stopImpersonation }
}
