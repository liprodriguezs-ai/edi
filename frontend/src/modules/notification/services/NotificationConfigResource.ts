import { apiClient } from '@/shared/api/apiClient'

/** Configuración de un evento para la organización (GET/PUT /config/notifications). */
export interface NotificationEventConfig {
  key: string
  name: string
  description: string | null
  audience: string
  is_mandatory: boolean
  supports_email: boolean
  supports_push: boolean
  supports_whatsapp: boolean
  is_active: boolean
  channel_email: boolean
  channel_push: boolean
  channel_whatsapp: boolean
}

export interface NotificationConfig {
  events: NotificationEventConfig[]
}

export type NotificationEventConfigPayload = Pick<
  NotificationEventConfig,
  'key' | 'is_active' | 'channel_email' | 'channel_push' | 'channel_whatsapp'
>

export const NotificationConfigResource = {
  get: async (): Promise<NotificationConfig> => {
    const { data } = await apiClient.get<{ data: NotificationConfig }>('/config/notifications')
    return data.data
  },
  update: async (events: NotificationEventConfigPayload[]): Promise<NotificationConfig> => {
    const { data } = await apiClient.put<{ data: NotificationConfig }>('/config/notifications', { events })
    return data.data
  },
}
