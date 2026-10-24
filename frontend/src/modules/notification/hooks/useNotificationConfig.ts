import {
  NotificationConfigResource,
  type NotificationConfig,
  type NotificationEventConfigPayload,
} from '@/modules/notification/services/NotificationConfigResource'
import { ApiError, formatApiErrorMessage } from '@/shared/api/apiClient'
import { toast } from '@/shared/hooks/useToast'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

const QUERY_KEY = ['notification-config']

/** Canales por evento de la organización: lectura + guardado. */
export function useNotificationConfig() {
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery<NotificationConfig>({
    queryKey: QUERY_KEY,
    queryFn: () => NotificationConfigResource.get(),
  })

  const updateMutation = useMutation({
    mutationFn: (events: NotificationEventConfigPayload[]) => NotificationConfigResource.update(events),
    onSuccess: (result) => {
      toast.success('Configuración de notificaciones guardada')
      queryClient.setQueryData(QUERY_KEY, result)
    },
    onError: (error) => toast.error(
      error instanceof ApiError ? formatApiErrorMessage(error) : 'No se pudo guardar la configuración',
    ),
  })

  return { config: data, isLoading, updateMutation }
}
