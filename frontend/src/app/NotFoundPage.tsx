import { EntityNotFound } from '@/shared/components/EntityNotFound'

export function NotFoundPage() {
  return (
    <EntityNotFound
      title='Esta página no existe'
      description='Revisa la dirección o vuelve al inicio.'
      backTo='/'
      backLabel='Volver al inicio'
    />
  )
}
