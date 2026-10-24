import { createSimpleCatalogPage } from '@/modules/catalogs/createCatalogPage'

/**
 * Páginas CRUD de los catálogos autoadministrables de la organización (tenant-scoped).
 * Cada organización ve y edita SOLO sus filas; las filas de sistema (candado) las
 * usan flujos automáticos y no pueden eliminarse.
 */

// PatientRecord (edi-clinic-and-patient-registry) — catálogos tenant-scoped SIN
// columna `order` (design.md §3.2).
export const CaregiverRelationshipPage = createSimpleCatalogPage({
  title: 'Parentescos',
  description: 'Parentescos entre un paciente y sus cuidadores (madre, padre, tutor legal…)',
  itemLabel: 'parentesco',
  entity: 'caregiver_relationship',
})

// Stimulation (edi-stimulation-sessions) — catálogos tenant-scoped SIN
// columna `order` (design.md §3: name/description/is_active únicamente).
export const StimulationDynamicPage = createSimpleCatalogPage({
  title: 'Dinámicas de Estimulación',
  description: 'Dinámicas usadas en las secciones de integración y actividad central',
  itemLabel: 'dinámica',
  itemGender: 'f',
  entity: 'stimulation_dynamic',
})

export const MassageMovementPage = createSimpleCatalogPage({
  title: 'Movimientos de Masaje',
  description: 'Movimientos aplicados a una zona corporal en la sección de preparación',
  itemLabel: 'movimiento',
  entity: 'massage_movement',
})

export const DidacticMaterialPage = createSimpleCatalogPage({
  title: 'Materiales Didácticos',
  description: 'Sugerencias de materiales para la sesión (texto libre en la sesión)',
  itemLabel: 'material',
  entity: 'didactic_material',
})

export const SongPage = createSimpleCatalogPage({
  title: 'Canciones',
  description: 'Sugerencias de canciones para la sesión (texto libre en la sesión)',
  itemLabel: 'canción',
  itemGender: 'f',
  entity: 'song',
})

export const StimulationGroupTypePage = createSimpleCatalogPage({
  title: 'Tipos de Grupo',
  description: 'Tipos de grupo de estimulación (grupo abierto…)',
  itemLabel: 'tipo de grupo',
  entity: 'stimulation_group_type',
})

// FollowUp (edi-followup-and-referral)
export const ReferralSpecialtyPage = createSimpleCatalogPage({
  title: 'Especialidades de Referencia',
  description: 'Especialidades sugeridas al registrar una referencia a especialista',
  itemLabel: 'especialidad',
  itemGender: 'f',
  entity: 'referral_specialty',
})
