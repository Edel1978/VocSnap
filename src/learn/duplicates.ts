// Doppelte Wörter erkennen: gleicher Begriff, Groß-/Kleinschreibung und Leerzeichen egal.
export function termKey(term: string): string {
  return term.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
}

// Sucht ein vorhandenes Wort mit gleichem Begriff, außer dem Wort selbst (beim Bearbeiten).
export function findDuplicate<T extends { id: string; term: string }>(words: T[], term: string, exceptId?: string): T | undefined {
  const key = termKey(term)
  if (!key) return undefined
  return words.find((w) => w.id !== exceptId && termKey(w.term) === key)
}

// Für eine Liste neuer Wörter: welche Zeilen schon in der Lektion stehen oder in der Liste weiter oben vorkommen.
export function duplicateRows(existing: { term: string }[], rows: { term: string }[]): boolean[] {
  const seen = new Set(existing.map((w) => termKey(w.term)))
  return rows.map((r) => {
    const key = termKey(r.term)
    if (!key) return false
    const dup = seen.has(key)
    seen.add(key)
    return dup
  })
}
