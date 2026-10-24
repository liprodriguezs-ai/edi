import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import type { IAgeGroupOption } from '@/modules/screening/schema'
import { ScreeningResource } from '@/modules/screening/services/ScreeningResource'
import { ageGroupOptionLabel } from '@/modules/screening/utils/ageGroupCopy'
import { Panel } from '@/shared/components/molecules/Panel'
import { SearchSelect } from '@/shared/components/SearchSelect'
import { toast } from '@/shared/hooks/useToast'
import { useEffect, useState } from 'react'

interface ChosenGroupStepProps {
  onStart: (_ageGroupId: string) => void
  onCancel: () => void
  isStarting?: boolean
}

/**
 * "Prueba EDI a elección" from the record menu, shown in the record itself: the
 * evaluator picks the group of the evaluation to apply (the legacy
 * "Evaluación a realizar" select). Today's visit is only resolved on "Empezar",
 * so cancelling leaves no empty visit behind.
 */
export function ChosenGroupStep({ onStart, onCancel, isStarting = false }: ChosenGroupStepProps) {
  const [groups, setGroups] = useState<IAgeGroupOption[] | null>(null)
  const [ageGroupId, setAgeGroupId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ScreeningResource.ageGroups()
      .then((data) => {
        if (!cancelled) setGroups(data)
      })
      .catch(() => {
        if (cancelled) return
        setGroups([])
        toast.error('No se pudieron cargar los grupos de la Prueba EDI')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <Panel title='Prueba EDI a elección' description='Tú eliges el grupo de la evaluación a realizar.'>
      <div className='space-y-4'>
        <Field>
          <FieldLabel htmlFor='chosen-age-group' required>
            Evaluación a realizar
          </FieldLabel>
          <SearchSelect<IAgeGroupOption>
            id='chosen-age-group'
            value={ageGroupId}
            onChange={(value) => setAgeGroupId((Array.isArray(value) ? value[0] : value) ?? null)}
            options={groups ?? []}
            isLoading={groups === null}
            isDisabled={groups === null || isStarting}
            getOptionLabel={ageGroupOptionLabel}
            placeholder='Selecciona el grupo…'
          />
          <FieldDescription>La calificación usa las reglas del grupo elegido.</FieldDescription>
        </Field>
        <div className='flex flex-wrap justify-end gap-2'>
          <Button type='button' variant='outline' onClick={onCancel} disabled={isStarting}>
            Cancelar
          </Button>
          <Button
            type='button'
            disabled={ageGroupId === null}
            loading={isStarting}
            onClick={() => ageGroupId && onStart(ageGroupId)}
          >
            Empezar Prueba EDI
          </Button>
        </div>
      </div>
    </Panel>
  )
}
