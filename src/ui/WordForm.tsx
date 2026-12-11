import { useRef, useState, type FormEvent } from 'react'
import type { WordInput } from '../data/types'
import { meanings } from '../learn/tolerance'
import { ErrorBox } from './components'
import { button, input, primary } from './ui'

export type WordFields = Pick<WordInput, 'term' | 'translation'> &
  Required<Pick<WordInput, 'example_sentence' | 'warning_note' | 'word_type'>>

const EMPTY: WordFields = { term: '', translation: '', example_sentence: '', warning_note: '', word_type: '' }

export function WordForm(props: {
  initial?: WordFields
  submitLabel: string
  onSubmit: (w: WordFields) => Promise<void>
  onCancel?: () => void
}) {
  const [w, setW] = useState<WordFields>(props.initial ?? EMPTY)
  // Jede Bedeutung in einem eigenen Feld, gespeichert wird wie bisher „Bank, Ufer".
  const [parts, setParts] = useState<string[]>(() => {
    const m = meanings(props.initial?.translation ?? '')
    return m.length ? m : ['']
  })
  const [more, setMore] = useState(Boolean(props.initial?.example_sentence || props.initial?.warning_note || props.initial?.word_type))
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const termRef = useRef<HTMLInputElement>(null)
  const set = (k: keyof WordFields) => (e: { target: { value: string } }) => setW({ ...w, [k]: e.target.value })
  const translation = parts.map((p) => p.trim()).filter(Boolean).join(', ')
  const valid = w.term.trim() && translation
  const setPart = (i: number, v: string) => setParts(parts.map((p, j) => (j === i ? v : p)))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setFailed(false)
    try {
      const clean = Object.fromEntries(Object.entries({ ...w, translation }).map(([k, v]) => [k, v.trim()])) as WordFields
      await props.onSubmit(clean)
      if (!props.initial) {
        setW(EMPTY)
        setParts([''])
        termRef.current?.focus()
      }
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <input ref={termRef} className={input} placeholder="Begriff (Fremdsprache)" value={w.term} onChange={set('term')} autoCapitalize="off" />
      {parts.map((p, i) => (
        <div key={i} className="flex gap-2">
          <input
            className={input}
            placeholder={i === 0 ? 'Übersetzung' : `${i + 1}. Bedeutung`}
            aria-label={i === 0 ? 'Übersetzung' : `${i + 1}. Bedeutung`}
            value={p}
            autoFocus={i > 0 && i === parts.length - 1 && !p}
            onChange={(e) => setPart(i, e.target.value)}
          />
          {i > 0 && (
            <button
              type="button"
              aria-label={`${i + 1}. Bedeutung entfernen`}
              className="flex size-11 shrink-0 items-center justify-center self-center rounded-full text-lg text-slate-400 active:bg-slate-200 dark:active:bg-slate-800"
              onClick={() => setParts(parts.filter((_, j) => j !== i))}
            >
              ✕
            </button>
          )}
        </div>
      ))}
      <button type="button" className="block text-sm text-indigo-600 dark:text-indigo-400" onClick={() => setParts([...parts, ''])}>
        + Weitere Bedeutung
      </button>
      {parts.length > 1 && <p className="text-xs text-slate-500">Beim Üben reicht eine der Bedeutungen.</p>}
      {more ? (
        <>
          <input className={input} placeholder="Beispielsatz" value={w.example_sentence} onChange={set('example_sentence')} />
          <input className={input} placeholder="Warnhinweis „Falscher Freund“" value={w.warning_note} onChange={set('warning_note')} />
          <input className={input} placeholder="Wortart (z. B. Verb)" value={w.word_type} onChange={set('word_type')} />
        </>
      ) : (
        <button type="button" className="block text-sm text-indigo-600 dark:text-indigo-400" onClick={() => setMore(true)}>
          + Beispielsatz, Warnhinweis, Wortart
        </button>
      )}
      <div className="flex gap-2">
        <button type="submit" className={`${primary} flex-1 py-2`} disabled={!valid || busy}>
          {props.submitLabel}
        </button>
        {props.onCancel && (
          <button type="button" className={button} onClick={props.onCancel}>
            Abbrechen
          </button>
        )}
      </div>
      {failed && <ErrorBox>Speichern hat nicht geklappt. Bitte nochmal versuchen.</ErrorBox>}
    </form>
  )
}
