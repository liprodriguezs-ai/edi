import { questionLines } from '@/shared/utils/instrumentText'

/** Renders an instrument question, turning its `<br>` markers into line breaks. */
export function QuestionText({ question }: { question: string }) {
  const lines = questionLines(question)
  return (
    <>
      {lines.map((line, index) => (
        <span key={index}>
          {line}
          {index < lines.length - 1 && <br />}
        </span>
      ))}
    </>
  )
}
