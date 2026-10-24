import { answerLabel, questionLines, questionPlainText } from '@/shared/utils/instrumentText'
import { describe, expect, it } from 'vitest'

describe('instrumentText', () => {
  it('splits a <br>-marked question into trimmed lines', () => {
    expect(questionLines('Intro: <br> • Uno <BR/> • Dos')).toEqual(['Intro:', '• Uno', '• Dos'])
  })

  it('keeps a plain question as a single line', () => {
    expect(questionLines('¿Sostiene la cabeza?')).toEqual(['¿Sostiene la cabeza?'])
  })

  it('flattens <br> markers into spaces for accessible names', () => {
    expect(questionPlainText('Intro: <br> • Uno <br> • Dos')).toBe('Intro: • Uno • Dos')
  })

  it('shows the stored SI/NO answers as Sí/No', () => {
    expect(answerLabel('SI')).toBe('Sí')
    expect(answerLabel(' no ')).toBe('No')
    expect(answerLabel('A veces')).toBe('A veces')
  })
})
