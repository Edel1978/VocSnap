import { describe, expect, it } from 'vitest'
import { duplicateRows, findDuplicate, termKey } from './duplicates'

describe('Doppelte Wörter', () => {
  it('vergleicht ohne Groß-/Kleinschreibung und Leerzeichen', () => {
    expect(termKey('  The   Dog ')).toBe('the dog')
  })

  it('findet ein vorhandenes Wort, aber nicht das Wort selbst', () => {
    const words = [{ id: '1', term: 'bank' }, { id: '2', term: 'dog' }]
    expect(findDuplicate(words, 'Bank')?.id).toBe('1')
    expect(findDuplicate(words, 'bank', '1')).toBeUndefined()
    expect(findDuplicate(words, 'cat')).toBeUndefined()
    expect(findDuplicate(words, '  ')).toBeUndefined()
  })

  it('markiert Zeilen, die schon da sind oder doppelt in der Liste stehen', () => {
    expect(duplicateRows([{ term: 'dog' }], [{ term: 'Dog' }, { term: 'cat' }, { term: 'cat ' }, { term: '' }])).toEqual([
      true,
      false,
      true,
      false,
    ])
  })
})
