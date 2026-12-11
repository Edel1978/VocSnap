import { useState } from 'react'
import { duplicateRows } from '../learn/duplicates'
import { meanings } from '../learn/tolerance'
import type { ScannedWord } from '../providers/types'
import { useApp } from './AppContext'
import { useAsync } from './useAsync'
import { ErrorBox, Section } from './components'
import { button, danger, input, muted, primary, wordsLabel } from './ui'

const small = `${input} px-2 py-1 text-sm`

type Row = ScannedWord & { parts: string[] }

// Prüfansicht für erkannte oder eingefügte Vokabeln. Speichert gültige Zeilen in die Lektion.
export function ReviewList(props: {
  lessonId: string
  initial: ScannedWord[]
  skipped: string[]
  // Kleiner Hinweis, z. B. welcher Anbieter das Ergebnis geliefert hat.
  note?: string
  onBack: () => void
  onSaved: () => void
}) {
  const { store } = useApp()
  // Jede Bedeutung in einem eigenen Feld, gespeichert wird „Bank, Ufer".
  const [rows, setRows] = useState<Row[]>(() =>
    props.initial.map((r) => {
      const m = meanings(r.translation)
      return { ...r, parts: m.length ? m : [''] }
    }),
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [asking, setAsking] = useState(false)
  const [existing] = useAsync(() => store.listWords(props.lessonId), [store, props.lessonId])
  const known = existing.state === 'ready' ? existing.data : []
  const dup = duplicateRows(known, rows)
  const translationOf = (r: Row) => r.parts.map((p) => p.trim()).filter(Boolean).join(', ')
  const isValid = (r: Row) => Boolean(r.term.trim() && translationOf(r))
  const valid = rows.filter(isValid)
  const dupCount = rows.filter((r, i) => dup[i] && isValid(r)).length

  const set = (i: number, patch: Partial<Row>) => {
    setAsking(false)
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  }
  const setPart = (i: number, k: number, v: string) => set(i, { parts: rows[i].parts.map((p, j) => (j === k ? v : p)) })

  const save = async (withDuplicates: boolean) => {
    const chosen = rows.filter((r, i) => isValid(r) && (withDuplicates || !dup[i]))
    setAsking(false)
    setBusy(true)
    setError(false)
    try {
      await store.createWords(
        chosen.map((r) => ({
          lesson_id: props.lessonId,
          term: r.term.trim(),
          translation: translationOf(r),
          example_sentence: r.example_sentence?.trim() ?? '',
          warning_note: r.warning_note?.trim() ?? '',
          word_type: r.word_type?.trim() ?? '',
        })),
      )
      props.onSaved()
    } catch {
      setError(true)
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Section title={`Prüfen (${valid.length})`}>
        {props.note && <p className="-mt-2 mb-2 text-xs text-slate-500">{props.note}</p>}
        {rows.length === 0 && <p className={muted}>Keine Vokabeln mehr in der Liste.</p>}
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {rows.map((r, i) => (
            <li key={i} className="space-y-1 py-2">
              <div className="flex items-start gap-2">
                <input className={small} value={r.term} aria-label="Begriff" onChange={(e) => set(i, { term: e.target.value })} />
                <div className="w-full space-y-1">
                  {r.parts.map((p, k) => (
                    <input
                      key={k}
                      className={small}
                      value={p}
                      placeholder={k === 0 ? 'Übersetzung' : `${k + 1}. Bedeutung`}
                      aria-label={k === 0 ? 'Übersetzung' : `${k + 1}. Bedeutung`}
                      autoFocus={k > 0 && k === r.parts.length - 1 && !p}
                      onChange={(e) => setPart(i, k, e.target.value)}
                    />
                  ))}
                  <button type="button" className="block text-xs text-indigo-600 dark:text-indigo-400" onClick={() => set(i, { parts: [...r.parts, ''] })}>
                    + Bedeutung
                  </button>
                </div>
                <button
                  type="button"
                  className={danger}
                  aria-label="Zeile entfernen"
                  onClick={() => setRows(rows.filter((_, j) => j !== i))}
                >
                  ✕
                </button>
              </div>
              {dup[i] && <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">Steht schon in der Lektion</p>}
              {r.example_sentence !== undefined && r.example_sentence !== '' && (
                <input
                  className={`${small} italic`}
                  value={r.example_sentence}
                  aria-label="Beispielsatz"
                  onChange={(e) => set(i, { example_sentence: e.target.value })}
                />
              )}
              {r.warning_note !== undefined && r.warning_note !== '' && (
                <input
                  className={`${small} text-amber-600 dark:text-amber-400`}
                  value={r.warning_note}
                  aria-label="Warnhinweis"
                  onChange={(e) => set(i, { warning_note: e.target.value })}
                />
              )}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="mt-2 text-sm text-indigo-600 dark:text-indigo-400"
          onClick={() => setRows([...rows, { term: '', translation: '', parts: [''] }])}
        >
          + Zeile
        </button>
        {props.skipped.length > 0 && (
          <div className="mt-3">
            <p className={muted}>Nicht erkannt ({props.skipped.length}):</p>
            <ul className="mt-1 text-sm text-slate-500">
              {props.skipped.map((s, i) => (
                <li key={i} className="truncate">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>
      {error && <ErrorBox>Speichern fehlgeschlagen.</ErrorBox>}
      {asking ? (
        <div role="alert" className="space-y-2 rounded-2xl bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <p>
            {dupCount === 1 ? '1 Wort steht' : `${dupCount} Wörter stehen`} schon in der Lektion. Trotzdem hinzufügen?
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={`${button} py-2`} disabled={busy || valid.length === dupCount} onClick={() => save(false)}>
              Nein, weglassen
            </button>
            <button type="button" className={`${primary} py-2`} disabled={busy} onClick={() => save(true)}>
              Ja, trotzdem
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" className={button} onClick={props.onBack}>
            Zurück
          </button>
          <button
            type="button"
            className={`${primary} flex-1`}
            disabled={valid.length === 0 || busy}
            onClick={() => (dupCount > 0 ? setAsking(true) : save(true))}
          >
            {wordsLabel(valid.length)} speichern
          </button>
        </div>
      )}
    </div>
  )
}
