import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useNavSections } from '@/shared/hooks/useNavSections'
import { PatientResource } from '@/modules/patient/services/PatientResource'
import { useRecordRoute } from '@/modules/patient/recordContext'
import {
  DEFAULT_RECORD_SECTION,
  recordSectionLabel,
  recordSectionUrl,
  type RecordSection,
} from '@/modules/patient/recordSections'
import { patientFullName } from '@/modules/patient/schema'
import { UnsavedChangesDialog } from '@/shared/components/ConfirmDialog'
import { allowNextNavigation } from '@/shared/components/navigationHolds'
import { hasUnsavedPanels } from '@/shared/hooks/useUnsavedPanels'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useQuery } from '@tanstack/react-query'
import { Search, UserRound } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

interface PaletteEntry {
  title: string
  url: string
  section?: string
  icon?: React.ComponentType<{ className?: string }>
}

function flattenSections(sections: ReturnType<typeof useNavSections>['sections']): PaletteEntry[] {
  const entries: PaletteEntry[] = []
  for (const section of sections) {
    for (const item of section.items) {
      if (item.items?.length) {
        for (const sub of item.items) {
          entries.push({ title: sub.title, url: sub.url, section: item.title, icon: sub.icon })
        }
      } else if (item.url && item.url !== '#') {
        entries.push({ title: item.title, url: item.url, section: section.label, icon: item.icon })
      }
    }
  }
  // Dedup por url (un módulo puede vivir en dos sistemas)
  const seen = new Set<string>()
  return entries.filter((e) => (seen.has(e.url) ? false : (seen.add(e.url), true)))
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

const MIN_PATIENT_TERM = 2
const SEARCH_DELAY_MS = 300

/** Patients matching the typed text; asks the server only once typing pauses. */
function usePatientEntries(query: string, enabled: boolean, section: RecordSection) {
  const [term, setTerm] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query])

  const canRead = usePermissions('read.patient')
  const canSearch = enabled && canRead && term.length >= MIN_PATIENT_TERM
  const { data, isFetching } = useQuery({
    queryKey: ['patient', 'palette', term],
    enabled: canSearch,
    queryFn: () => PatientResource.searchByTerm(term),
  })
  const isCurrent = canSearch && term === query.trim()
  const entries = useMemo<PaletteEntry[]>(
    () =>
      isCurrent
        ? (data ?? []).map((patient) => ({
            title: patientFullName(patient),
            url: recordSectionUrl(patient.id, section),
            section: `Paciente · Exp. ${patient.record_number}`,
            icon: UserRound,
          }))
        : [],
    [data, isCurrent, section]
  )
  const isWaiting = query.trim().length >= MIN_PATIENT_TERM && canRead && (!isCurrent || isFetching)
  return { entries, isSearching: isWaiting }
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (_open: boolean) => void
}

/**
 * Paleta de comandos (⌘K) — navegación rápida a los módulos visibles
 * para el usuario (mismo filtrado de permisos que el sidebar).
 */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const { sections } = useNavSections()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const { pathname, search } = useLocation()
  const here = `${pathname}${search}`
  const [heldUrl, setHeldUrl] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const entries = useMemo(() => flattenSections(sections), [sections])

  // From a record, another patient opens in the same section.
  const section = useRecordRoute()?.section ?? DEFAULT_RECORD_SECTION
  const patients = usePatientEntries(query, open, section)

  const modules = useMemo(() => {
    const q = normalize(query.trim())
    if (!q) return entries
    return entries.filter(
      (e) => normalize(e.title).includes(q) || (e.section && normalize(e.section).includes(q)),
    )
  }, [entries, query])
  const results = useMemo(() => [...modules, ...patients.entries], [modules, patients.entries])

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setQuery('')
      setActiveIndex(0)
    }
    onOpenChange(nextOpen)
  }

  const goTo = (entry: PaletteEntry) => {
    handleOpenChange(false)
    // Already there: an open panel keeps its edits.
    if (entry.url === here) return
    if (hasUnsavedPanels()) setHeldUrl(entry.url)
    else navigate(entry.url)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault()
      goTo(results[activeIndex])
    }
  }

  useEffect(() => {
    const active = listRef.current?.querySelector('[data-active="true"]')
    active?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  return (
    <>
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="top-[20%] sm:max-w-lg translate-y-0 gap-0 p-0"
        aria-describedby={undefined}
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Buscar paciente o módulo</DialogTitle>
        <div className="flex items-center gap-2.5 border-b border-[var(--line-2)] px-4">
          <Search className="size-4 flex-none text-[var(--ink-4)]" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={handleKeyDown}
            placeholder="Buscar paciente, módulo o pantalla…"
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-4)]"
            aria-label="Buscar paciente, módulo o pantalla"
          />
          <kbd className="rounded-none border border-border px-1.5 py-0.5 text-[10.5px] text-[var(--ink-4)]">
            esc
          </kbd>
        </div>
        <div ref={listRef} className="max-h-[320px] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-[var(--ink-3)]">
              {patients.isSearching ? 'Buscando…' : `Sin resultados para “${query}”.`}
            </p>
          ) : (
            results.map((entry, index) => {
              const Icon = entry.icon
              return (
                <button
                  key={entry.url}
                  type="button"
                  data-active={index === activeIndex}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => goTo(entry)}
                  className="flex w-full items-center gap-2.5 rounded-none px-3 py-2.5 text-left text-[13.5px] text-[var(--ink-2)] transition-colors data-[active=true]:bg-[var(--surface-2)] data-[active=true]:text-foreground"
                >
                  {Icon ? <Icon className="size-4 flex-none text-[var(--ink-3)]" /> : null}
                  <span className="font-medium">{entry.title}</span>
                  {entry.section && (
                    <span className="ml-auto text-[11.5px] text-[var(--ink-4)]">{entry.section}</span>
                  )}
                </button>
              )
            })
          )}
        </div>
        {patients.entries.length > 0 && section !== DEFAULT_RECORD_SECTION && (
          <p className="border-t border-[var(--line-2)] px-4 py-2.5 text-xs text-muted-foreground">
            El paciente se abre en la misma sección: {recordSectionLabel(section)}
          </p>
        )}
      </DialogContent>
    </Dialog>
    <UnsavedChangesDialog
      isOpen={heldUrl !== null}
      onLeave={() => {
        if (heldUrl) {
          allowNextNavigation()
          navigate(heldUrl)
        }
        setHeldUrl(null)
      }}
      onStay={() => setHeldUrl(null)}
    />
    </>
  )
}
