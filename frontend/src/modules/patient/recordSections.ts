import {
  Apple,
  Baby,
  CalendarDays,
  ClipboardCheck,
  DoorOpen,
  Flag,
  House,
  ListChecks,
  UserRound,
  type LucideIcon,
} from 'lucide-react'

/**
 * Sections of the patient record, selected by `?tab=` so other screens can link
 * straight to one. The record menu lives in the app sidebar (see
 * `PatientRecordNav`), grouped like the legacy "expediente" menu.
 */
export const RECORD_SECTIONS = [
  'resumen',
  'datos',
  'perinatales',
  'pruebas',
  'nutricion',
  'citas',
  'seguimientos',
  'visitas',
] as const

export type RecordSection = (typeof RECORD_SECTIONS)[number]

export const DEFAULT_RECORD_SECTION: RecordSection = 'resumen'

/** Query param that opens "Nueva Prueba EDI" from the menu; `eleccion` = chosen age group. */
export const NEW_TEST_PARAM = 'nueva'
export const NEW_TEST_CHOSEN = 'eleccion'

const SECTION_LABELS: Record<RecordSection, string> = {
  resumen: 'Resumen',
  datos: 'Datos y cuidadores',
  perinatales: 'Antecedentes perinatales',
  pruebas: 'Prueba EDI',
  nutricion: 'Estado nutricional',
  citas: 'Citas',
  seguimientos: 'Seguimientos',
  visitas: 'Visitas',
}

export function isRecordSection(value: string | null): value is RecordSection {
  return RECORD_SECTIONS.includes(value as RecordSection)
}

export function recordSectionLabel(section: RecordSection): string {
  return SECTION_LABELS[section]
}

export function recordSectionUrl(patientId: string, section: RecordSection): string {
  return section === DEFAULT_RECORD_SECTION ? `/patient/${patientId}` : `/patient/${patientId}?tab=${section}`
}

export interface RecordNavItem {
  /** Section it opens; the "a elección" entry opens `pruebas` plus the dialog. */
  section: RecordSection
  label: string
  to: string
  icon: LucideIcon
  /** Ability needed to see it; none = everyone who can open the record. */
  permission?: string
  /** True for the entry that opens the "a elección" dialog instead of a plain section. */
  opensChosenTest?: boolean
}

export interface RecordNavGroup {
  label: string
  items: RecordNavItem[]
}

function sectionItem(patientId: string, section: RecordSection, icon: LucideIcon, permission?: string): RecordNavItem {
  return { section, label: SECTION_LABELS[section], to: recordSectionUrl(patientId, section), icon, permission }
}

export function recordNavGroups(patientId: string): RecordNavGroup[] {
  return [
    {
      label: 'Expediente',
      items: [
        sectionItem(patientId, 'resumen', House),
        sectionItem(patientId, 'datos', UserRound),
        sectionItem(patientId, 'perinatales', Baby),
      ],
    },
    {
      label: 'Evaluaciones',
      items: [
        sectionItem(patientId, 'pruebas', ClipboardCheck, 'read.screening'),
        {
          section: 'pruebas',
          label: 'Prueba EDI a elección',
          to: `/patient/${patientId}?tab=pruebas&${NEW_TEST_PARAM}=${NEW_TEST_CHOSEN}`,
          icon: ListChecks,
          permission: 'create.screening',
          opensChosenTest: true,
        },
        sectionItem(patientId, 'nutricion', Apple, 'read.nutritional_assessment'),
      ],
    },
    {
      label: 'Atención',
      items: [
        sectionItem(patientId, 'citas', CalendarDays, 'read.appointment'),
        sectionItem(patientId, 'seguimientos', Flag, 'read.follow_up'),
        sectionItem(patientId, 'visitas', DoorOpen),
      ],
    },
  ]
}

export function visibleRecordNavGroups(
  groups: RecordNavGroup[],
  can: (_permission: string) => boolean
): RecordNavGroup[] {
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.permission || can(item.permission)) }))
    .filter((group) => group.items.length > 0)
}
