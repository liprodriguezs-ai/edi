import type { BirthRecordPayload, IBirthRecord } from '@/modules/patient/schemas/birthRecordSchema'
import { createCrudApi } from '@/shared/api/resourceApi'

export const BirthRecordResource = createCrudApi<IBirthRecord, BirthRecordPayload>({
  basePath: '/birth_record',
})
