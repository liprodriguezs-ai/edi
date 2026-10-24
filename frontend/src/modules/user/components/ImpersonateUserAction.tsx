import { Button } from '@/components/ui/button'
import type { IRole } from '@/modules/role/schema'
import type { IUser } from '@/modules/user/schema'
import { ApiError, formatApiErrorMessage } from '@/shared/api/apiClient'
import { useImpersonation } from '@/shared/auth/useImpersonation'
import { useSession } from '@/shared/auth/useSession'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { useRoles } from '@/shared/hooks/useRoles'
import { toast } from '@/shared/hooks/useToast'
import { ERoleUserSlug } from '@/shared/interfaces/Entity'
import { useMutation } from '@tanstack/react-query'
import { LogIn } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

/**
 * Super admin: inicia sesión como el usuario de la fila. No se ofrece sobre uno
 * mismo, sobre otro super admin ni sobre cuentas desactivadas (el backend
 * también lo rechaza).
 */
export function ImpersonateUserAction({ user }: { user: IUser }) {
  const { hasRole } = useRoles()
  const { user: currentUser } = useSession()
  const { start, isImpersonating } = useImpersonation()
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const mutation = useMutation({
    mutationFn: () => start(user.id),
    onSuccess: () => {
      setConfirmOpen(false)
      navigate('/', { replace: true })
    },
    onError: (error) =>
      toast.error(error instanceof ApiError ? formatApiErrorMessage(error) : 'No se pudo iniciar sesión como este usuario'),
  })

  const targetIsSuperAdmin = user.roles?.some((role: IRole) => role.name === ERoleUserSlug.SUPER_ADMIN) ?? false
  const isSelf = currentUser?.id === user.id
  const isInactive = user.auth_active === false

  if (!hasRole(ERoleUserSlug.SUPER_ADMIN) || isImpersonating || isSelf || targetIsSuperAdmin || isInactive) {
    return null
  }

  const displayName = user.full_name ?? user.name ?? 'este usuario'

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="size-8 text-[var(--ink-4)] hover:text-[var(--ink-1)]"
        onClick={() => setConfirmOpen(true)}
        aria-label={`Iniciar sesión como ${displayName}`}
        title="Iniciar sesión como este usuario"
      >
        <LogIn className="size-4" />
      </Button>

      <ConfirmDialog
        isOpen={confirmOpen}
        isLoading={mutation.isPending}
        title="Iniciar sesión como usuario"
        description={`Vas a usar la app como ${displayName} (${user.email}), con sus permisos y su organización. Lo que hagas quedará registrado a nombre de ese usuario; el inicio y el fin de la sesión se registran a tu nombre. Para volver a tu cuenta usa “Volver a mi cuenta” en la barra superior.`}
        confirmLabel="Iniciar sesión"
        onConfirm={() => mutation.mutate()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
