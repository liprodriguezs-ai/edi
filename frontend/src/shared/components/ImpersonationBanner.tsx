import { Button } from '@/components/ui/button'
import { useImpersonation } from '@/shared/auth/useImpersonation'
import { useSession } from '@/shared/auth/useSession'
import { UserRoundCog } from 'lucide-react'
import { useState } from 'react'

/**
 * Aviso permanente mientras el super admin usa la app como otro usuario, con
 * la salida siempre a la vista. No se pinta en una sesión normal.
 */
export function ImpersonationBanner() {
  const { impersonator, stop } = useImpersonation()
  const { user } = useSession()
  const [isLeaving, setIsLeaving] = useState(false)

  if (!impersonator) return null

  const handleLeave = () => {
    setIsLeaving(true)
    void stop()
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-primary px-4 py-2 text-[13.5px] text-primary-foreground"
    >
      <UserRoundCog className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0">
        Estás usando la app como <strong className="font-semibold">{user?.name}</strong>
        {user?.email ? ` (${user.email})` : ''}. Tu cuenta: {impersonator.name}.
      </p>
      <Button
        size="sm"
        variant="secondary"
        className="ml-auto h-7 shrink-0"
        onClick={handleLeave}
        disabled={isLeaving}
      >
        {isLeaving ? 'Volviendo…' : 'Volver a mi cuenta'}
      </Button>
    </div>
  )
}
