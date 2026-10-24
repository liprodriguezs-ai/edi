/**
 * The instrument stores its text verbatim from the official source: questions
 * carry `<br>` markers between list lines, and answers are stored as `SI`/`NO`.
 * These helpers turn that raw content into display text without touching the
 * versioned data itself.
 */
const LINE_BREAK = /<br\s*\/?>/i

export function questionLines(question: string): string[] {
  return question
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

/** Single-line version for accessible names (aria-label) and tooltips. */
export function questionPlainText(question: string): string {
  return questionLines(question).join(' ')
}

const ANSWER_LABELS: Record<string, string> = { SI: 'Sí', 'SÍ': 'Sí', NO: 'No' }

export function answerLabel(label: string): string {
  return ANSWER_LABELS[label.trim().toUpperCase()] ?? label
}
