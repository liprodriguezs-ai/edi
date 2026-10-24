import { Button } from '@/components/ui/button'
import type { EdiPlate } from '@/modules/screening/utils/ediPlates'

interface EdiTool {
  label: string
  file: string
}

interface EdiToolsBarProps {
  /** Láminas the applied group's items cite; see `platesInUse`. */
  plates: readonly EdiPlate[]
}

const MANUAL: EdiTool = { label: 'Manual', file: 'manual-edi-2a-edicion.pdf' }

/**
 * The "herramientas" of the Prueba EDI (S3): the láminas the patient is shown
 * during the test, only those the group uses, and the application manual,
 * always. Static assets served from `public/edi/`, each opened in a new tab so
 * the capture in progress is kept.
 */
export function EdiToolsBar({ plates }: EdiToolsBarProps) {
  const tools: EdiTool[] = [
    ...plates.map((plate) => ({ label: `Lámina ${plate}`, file: `lamina-${plate.toLowerCase()}.jpeg` })),
    MANUAL,
  ]
  return (
    <nav aria-label="Herramientas de la Prueba EDI" className="flex flex-wrap gap-2">
      {tools.map((tool) => (
        <Button key={tool.file} asChild variant="outline" size="sm">
          <a href={`/edi/${tool.file}`} target="_blank" rel="noopener noreferrer">
            {tool.label}
          </a>
        </Button>
      ))}
    </nav>
  )
}
