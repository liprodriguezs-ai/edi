import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { CloseOnBack } from '@/shared/components/CloseOnBack'
import { useRegisterUnsavedPanel } from '@/shared/hooks/useUnsavedPanels'
import { useWarnBeforeUnload } from '@/shared/hooks/useWarnBeforeUnload'
import { useState, type JSX, type ReactNode } from 'react'
import { Trash2 } from 'lucide-react'

export type ConfirmDialogVariant = 'delete' | 'default'

interface ConfirmDialogProps {
  isOpen: boolean
  /** Semantic variant: 'delete' shows destructive styling and copy; 'default' is generic confirm */
  variant?: ConfirmDialogVariant
  title?: ReactNode
  description?: ReactNode
  /** For variant='delete': e.g. "Empresa X" → "¿Eliminar Empresa X? Esta acción no se puede deshacer." */
  entityName?: string
  confirmLabel?: string
  cancelLabel?: string
  isLoading?: boolean
  onConfirm: () => void
  onCancel: () => void
  /** Override confirm button style; ignored when variant='delete' (uses destructive) */
  colorButtonConfirm?: string
  colorButtonCancel?: string
  /** Extra fields (e.g. a reason textarea) rendered between the description and the footer. */
  children?: ReactNode
  /** The extra fields have unsaved edits: cancelling (button, Escape, Back) asks first. */
  isDirty?: boolean
  /** Disables only the confirm button (e.g. while a required reason is empty). */
  confirmDisabled?: boolean
  /** Text on the confirm button while `isLoading` (defaults to "Procesando..." / "Eliminando..."). */
  loadingLabel?: string
  /** Destructive confirm button without the delete icon/copy (cancel, invalidate...). */
  destructive?: boolean
  /** Acknowledge-only dialog: a single confirm button (e.g. "Entendido"). */
  hideCancel?: boolean
  /** Custom media above the title (icon). Ignored for variant='delete', which has its own. */
  media?: ReactNode
  /** A second way forward, between cancel and confirm (e.g. "Aplicar otra prueba"). */
  secondaryAction?: { label: string; onClick: () => void }
}

/** Shared by every "Hay cambios sin guardar" notice. */
const UNSAVED_CHANGES_COPY = {
  title: 'Hay cambios sin guardar',
  description: 'Si sales ahora, se pierde lo que escribiste.',
  confirmLabel: 'Salir sin guardar',
  cancelLabel: 'Seguir editando',
  destructive: true,
} as const

/** Asks before losing edits. */
export function UnsavedChangesDialog({
  isOpen,
  onLeave,
  onStay,
}: {
  isOpen: boolean
  onLeave: () => void
  onStay: () => void
}) {
  return (
    <ConfirmDialog {...UNSAVED_CHANGES_COPY} isOpen={isOpen} onConfirm={onLeave} onCancel={onStay} />
  )
}

const DELETE_DEFAULTS = {
  title: 'Eliminar registro',
  confirmLabel: 'Eliminar',
  loadingLabel: 'Eliminando...',
  descriptionNoName: 'Esta acción no se puede deshacer. ¿Deseas continuar?',
  descriptionWithName: (name: string) =>
    `¿Eliminar "${name}"? Esta acción no se puede deshacer.`
} as const

const DEFAULT_DEFAULTS = {
  title: 'Confirmar',
  description: '¿Estás seguro de que quieres continuar?',
  confirmLabel: 'Confirmar',
  loadingLabel: 'Procesando...'
} as const

function resolveCopy(
  variant: ConfirmDialogVariant,
  overrides: {
    title?: ReactNode
    description?: ReactNode
    entityName?: string
    confirmLabel?: string
  }
): { title: ReactNode; description: ReactNode; confirmLabel: string; loadingLabel: string } {
  const isDelete = variant === 'delete'
  const title = overrides.title ?? (isDelete ? DELETE_DEFAULTS.title : DEFAULT_DEFAULTS.title)
  const description =
    overrides.description ??
    (isDelete
      ? overrides.entityName
        ? DELETE_DEFAULTS.descriptionWithName(overrides.entityName)
        : DELETE_DEFAULTS.descriptionNoName
      : DEFAULT_DEFAULTS.description)
  const confirmLabel =
    overrides.confirmLabel ??
    (isDelete ? DELETE_DEFAULTS.confirmLabel : DEFAULT_DEFAULTS.confirmLabel)
  const loadingLabel = isDelete ? DELETE_DEFAULTS.loadingLabel : DEFAULT_DEFAULTS.loadingLabel
  return { title, description, confirmLabel, loadingLabel }
}

/**
 * ConfirmDialog built on Radix UI AlertDialog.
 * Use variant="delete" for delete confirmations (destructive button, icon, clearer copy).
 */
export const ConfirmDialog = ({
  isOpen,
  variant = 'default',
  title,
  description,
  entityName,
  confirmLabel,
  cancelLabel = 'Cancelar',
  isLoading = false,
  onConfirm,
  onCancel,
  colorButtonConfirm = 'bg-primary hover:bg-primary/90',
  children,
  isDirty = false,
  confirmDisabled = false,
  loadingLabel: loadingLabelOverride,
  destructive = false,
  hideCancel = false,
  media,
  secondaryAction
}: ConfirmDialogProps): JSX.Element => {
  const isDelete = variant === 'delete'
  const isDestructive = isDelete || destructive
  const { title: resolvedTitle, description: resolvedDescription, confirmLabel: resolvedConfirmLabel, loadingLabel: defaultLoadingLabel } =
    resolveCopy(variant, { title, description, entityName, confirmLabel })
  const loadingLabel = loadingLabelOverride ?? defaultLoadingLabel

  const [isAsking, setIsAsking] = useState(false)
  const hasEdits = isOpen && isDirty
  useWarnBeforeUnload(hasEdits)
  useRegisterUnsavedPanel(hasEdits)
  const requestCancel = () => {
    if (hasEdits) setIsAsking(true)
    else onCancel()
  }

  return (
    <>
    <AlertDialog open={isOpen} onOpenChange={(open: boolean) => !open && requestCancel()}>
      {hasEdits && <CloseOnBack onClose={requestCancel} />}
      <AlertDialogContent>
        <AlertDialogHeader>
          {isDelete ? (
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2 className="size-8" aria-hidden />
            </AlertDialogMedia>
          ) : (
            media
          )}
          <AlertDialogTitle>{resolvedTitle}</AlertDialogTitle>
          <AlertDialogDescription>{resolvedDescription}</AlertDialogDescription>
        </AlertDialogHeader>
        {children && <div className="space-y-3">{children}</div>}
        <AlertDialogFooter>
          {!hideCancel && (
            <AlertDialogCancel onClick={requestCancel} disabled={isLoading}>
              {cancelLabel}
            </AlertDialogCancel>
          )}
          {secondaryAction && (
            <Button variant="outline" onClick={secondaryAction.onClick} disabled={isLoading}>
              {secondaryAction.label}
            </Button>
          )}
          <AlertDialogAction
            onClick={(event) => {
              // With extra fields the parent may keep the dialog open (validation, async);
              // it closes it through onCancel/isOpen instead of the default auto-close.
              if (children) event.preventDefault()
              onConfirm()
            }}
            disabled={isLoading || confirmDisabled}
            variant={isDestructive ? 'destructive' : undefined}
            className={!isDestructive ? colorButtonConfirm : undefined}
          >
            {isLoading ? loadingLabel : resolvedConfirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    {hasEdits && (
      <ConfirmDialog
        {...UNSAVED_CHANGES_COPY}
        isOpen={isAsking}
        onConfirm={() => {
          setIsAsking(false)
          onCancel()
        }}
        onCancel={() => setIsAsking(false)}
      />
    )}
    </>
  )
}
