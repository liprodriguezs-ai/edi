import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { CloseOnBack } from '@/shared/components/CloseOnBack'
import { allowNextNavigation } from '@/shared/components/navigationHolds'
import { ModalContext } from '@/shared/components/modalContext'
import { UnsavedChangesDialog } from '@/shared/components/ConfirmDialog'
import { useRegisterUnsavedPanel } from '@/shared/hooks/useUnsavedPanels'
import { useWarnBeforeUnload } from '@/shared/hooks/useWarnBeforeUnload'
import {
  useCallback,
  useContext,
  useMemo,
  useState,
  type JSX,
  type MouseEvent,
  type PropsWithChildren,
  type ReactNode,
} from 'react'
import { UNSAFE_NavigationContext } from 'react-router-dom'

type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'fullscreen'

/**
 * Panel widths. The body is a CSS container, so forms inside must use container
 * variants (`@md:`, `@xl:`) instead of viewport ones (`sm:`, `md:`): a 3-column
 * grid keyed on the viewport turns on in a narrow panel and crushes the fields.
 */
const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-xl',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
  fullscreen: 'sm:max-w-none',
}

interface ModalProps {
  isOpen: boolean
  title: ReactNode
  description?: ReactNode
  onClose: () => void
  footer?: ReactNode
  size?: ModalSize
  /** False for panels that live in the URL: there Back already closes them. */
  closeOnBack?: boolean
  /** Has unsaved edits: closing (X, Escape, Cancelar, Back) asks first. */
  isDirty?: boolean
  /** Called before closing when the user gives up the edits. */
  onDiscard?: () => void
}

/**
 * Modal component built on top of shadcn Sheet (right-side drawer).
 * Provides accessible side panels with proper focus management.
 */
export const Modal = ({
  isOpen,
  onClose,
  title,
  description,
  footer,
  size = 'md',
  closeOnBack = true,
  isDirty = false,
  onDiscard,
  children,
}: PropsWithChildren<ModalProps>): JSX.Element => {
  const [isFormDirty, setFormDirty] = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)
  /** Link inside the panel that waits for the answer. */
  const [heldLink, setHeldLink] = useState<string | null>(null)
  // Closed from outside (saved) with the notice open: do not show it next time.
  if (!isOpen && isConfirming) setIsConfirming(false)
  if (!isOpen && heldLink !== null) setHeldLink(null)
  // Not useNavigate: some panels render (in tests) without a router.
  const navigator = useContext(UNSAFE_NavigationContext)?.navigator
  const hasEdits = isOpen && (isDirty || isFormDirty)
  useWarnBeforeUnload(hasEdits)
  // Panels in the URL already ask through their own navigation guard.
  useRegisterUnsavedPanel(hasEdits && closeOnBack)

  const requestClose = useCallback(() => {
    if (hasEdits) setIsConfirming(true)
    else onClose()
  }, [hasEdits, onClose])
  const discard = () => {
    setIsConfirming(false)
    onDiscard?.()
    onClose()
    if (heldLink !== null) {
      allowNextNavigation()
      navigator?.push(heldLink)
    }
    setHeldLink(null)
  }
  const holdLink = (event: MouseEvent<HTMLElement>) => {
    const link = (event.target as HTMLElement).closest('a[href]')
    const isPlainClick = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey
    if (!hasEdits || !isPlainClick || !link || link.getAttribute('target') === '_blank') return
    const href = link.getAttribute('href') ?? ''
    if (!href.startsWith('/')) return
    event.preventDefault()
    event.stopPropagation()
    setHeldLink(href)
    setIsConfirming(true)
  }
  const context = useMemo(() => ({ requestClose, setFormDirty }), [requestClose])

  return (
    <ModalContext.Provider value={context}>
      <Sheet open={isOpen} onOpenChange={(open: boolean) => !open && requestClose()}>
        {isOpen && closeOnBack && <CloseOnBack onClose={requestClose} />}
        <SheetContent
          side='right'
          className={`flex w-full max-w-[100vw] flex-col gap-0 p-0 pb-[env(safe-area-inset-bottom)] ${SIZE_CLASSES[size]}`}
          {...(!description ? { 'aria-describedby': undefined } : {})}
        >
          <SheetHeader className='shrink-0 gap-1 border-b border-border px-6 py-5 pr-12'>
            <SheetTitle className='text-lg'>{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </SheetHeader>
          <div onClickCapture={holdLink} className='@container min-h-0 flex-1 overflow-y-auto px-6 py-6'>{children}</div>
          {footer && (
            <SheetFooter className='shrink-0 flex-col-reverse gap-2 border-t border-border px-6 py-4 sm:flex-row sm:justify-end'>
              {footer}
            </SheetFooter>
          )}
          <UnsavedChangesDialog
            isOpen={isConfirming}
            onLeave={discard}
            onStay={() => {
              setIsConfirming(false)
              setHeldLink(null)
            }}
          />
        </SheetContent>
      </Sheet>
    </ModalContext.Provider>
  )
}
