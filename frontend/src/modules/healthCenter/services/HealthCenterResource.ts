import type { HealthCenterFormValues, IHealthCenter } from '@/modules/healthCenter/schema'
import { apiClient } from '@/shared/api/apiClient'
import { createCrudApi } from '@/shared/api/resourceApi'

export const HealthCenterResource = createCrudApi<
  IHealthCenter,
  HealthCenterFormValues,
  Record<string, unknown>,
  { me: () => Promise<IHealthCenter> }
>({
  basePath: '/health_center',
  customMethods: (basePath) => ({
    /** The organization's single health center ("Mi centro"). */
    me: async () => {
      const { data } = await apiClient.get<{ data: IHealthCenter }>(`${basePath}/me`)
      return data.data
    },
  }),
})
