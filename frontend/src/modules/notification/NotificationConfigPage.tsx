import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { useNotificationConfig } from '@/modules/notification/hooks/useNotificationConfig'
import type {
  NotificationEventConfig,
  NotificationEventConfigPayload,
} from '@/modules/notification/services/NotificationConfigResource'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { InlineLoading } from '@/shared/components/molecules/InlineLoading'
import { Panel } from '@/shared/components/molecules/Panel'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useState } from 'react'

type ChannelField = 'channel_push' | 'channel_email' | 'channel_whatsapp'

const CHANNELS: ReadonlyArray<{
  field: ChannelField
  supports: 'supports_push' | 'supports_email' | 'supports_whatsapp'
  label: string
}> = [
  { field: 'channel_push', supports: 'supports_push', label: 'Push' },
  { field: 'channel_email', supports: 'supports_email', label: 'Correo' },
  { field: 'channel_whatsapp', supports: 'supports_whatsapp', label: 'WhatsApp' },
]

function toPayload(event: NotificationEventConfig): NotificationEventConfigPayload {
  return {
    key: event.key,
    is_active: event.is_active,
    channel_email: event.channel_email,
    channel_push: event.channel_push,
    channel_whatsapp: event.channel_whatsapp,
  }
}

function ConfigForm({ initial, canEdit, saving, onSave }: {
  initial: NotificationEventConfig[]
  canEdit: boolean
  saving: boolean
  onSave: (_events: NotificationEventConfigPayload[]) => void
}) {
  const [events, setEvents] = useState<NotificationEventConfig[]>(initial)
  const locked = !canEdit || saving

  const patch = (key: string, change: Partial<NotificationEventConfig>) => {
    setEvents((prev) => prev.map((event) => (event.key === key ? { ...event, ...change } : event)))
  }

  return (
    <div className="space-y-6">
      <Panel as="div" padding="none" className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Evento</TableHead>
              <TableHead scope="col" className="text-center">Activo</TableHead>
              {CHANNELS.map((channel) => (
                <TableHead key={channel.field} scope="col" className="text-center">{channel.label}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.map((event) => (
              <TableRow key={event.key}>
                <TableCell>
                  <p className="font-medium">{event.name}</p>
                  {event.description && (
                    <p className="mt-0.5 text-[12.5px] text-[var(--ink-3)]">{event.description}</p>
                  )}
                </TableCell>
                <TableCell className="text-center">
                  <Switch
                    checked={event.is_active}
                    onCheckedChange={(on) => patch(event.key, { is_active: on })}
                    disabled={locked || event.is_mandatory}
                    aria-label={`${event.name} · Activo`}
                  />
                </TableCell>
                {CHANNELS.map((channel) => (
                  <TableCell key={channel.field} className="text-center">
                    {event[channel.supports] ? (
                      <Checkbox
                        checked={event[channel.field]}
                        onCheckedChange={(checked) => patch(event.key, { [channel.field]: checked === true })}
                        disabled={locked || !event.is_active}
                        aria-label={`${event.name} · ${channel.label}`}
                      />
                    ) : (
                      <span className="text-[var(--ink-3)]" title="No disponible para este evento">—</span>
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>

      <p className="text-[12.5px] text-[var(--ink-3)]">
        Los avisos dentro de la app siempre se registran. WhatsApp se envía al teléfono de cada usuario y solo
        funciona cuando la plataforma tiene la cuenta de WhatsApp Business conectada.
      </p>

      {canEdit && (
        <div className="flex justify-end">
          <Button onClick={() => onSave(events.map(toPayload))} loading={saving}>
            {saving ? 'Guardando…' : 'Guardar configuración'}
          </Button>
        </div>
      )}
    </div>
  )
}

/** Canales de notificación por evento para toda la organización. */
export const NotificationConfigPage = () => {
  const { config, isLoading, updateMutation } = useNotificationConfig()
  const canEdit = usePermissions('update.setting')

  return (
    <div className="space-y-6">
      <PageHeader
        title="Canales de notificación"
        description="Elige por qué medios avisa la organización en cada evento"
      />
      {isLoading || !config ? (
        <InlineLoading name="notification-config" lines={6} />
      ) : (
        <ConfigForm
          initial={config.events}
          canEdit={canEdit}
          saving={updateMutation.isPending}
          onSave={(events) => updateMutation.mutate(events)}
        />
      )}
    </div>
  )
}
