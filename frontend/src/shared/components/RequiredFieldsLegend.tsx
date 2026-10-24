import { cn } from '@/lib/utils'

/**
 * Leyenda compartida "* Datos requeridos" para formularios.
 * El asterisco usa `text-destructive` para igualar el color del `*` que
 * `FieldLabel required` pinta en cada campo. Se coloca arriba del formulario.
 * Trae su propio margen inferior; dentro de un `FieldGroup` lo anula, porque
 * ahí el `gap` del grupo ya separa la leyenda del primer campo.
 */
export function RequiredFieldsLegend({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        'mb-6 text-sm text-muted-foreground [[data-slot=field-group]>&]:mb-0',
        className
      )}
    >
      <span className='text-destructive'>*</span> Datos requeridos
    </p>
  )
}
