import { TESSERACT_ASSETS, TESSERACT_LANGS } from '../config/providers'
import { wordsToPairs, type OcrWord } from './layout'
import { ScanError, type OcrProvider, type ScanRequest, type ScanResult } from './types'

export function tesseractLangs(sourceLang: string, targetLang: string): string[] {
  return [...new Set([sourceLang, targetLang].map((l) => TESSERACT_LANGS[l]).filter(Boolean))]
}

type Worker = Awaited<ReturnType<(typeof import('tesseract.js'))['createWorker']>>

// Ein Worker für mehrere Seiten: Laden von Kern und Sprachdaten dauert jedes Mal Sekunden.
// Nach einer Minute ohne Scan wird er beendet, damit er auf dem Handy keinen Speicher belegt.
const IDLE_MS = 60_000
let current: { key: string; worker: Promise<Worker> } | null = null
let idleTimer: ReturnType<typeof setTimeout> | undefined
let onProgress: ((p: number) => void) | undefined

function stopWorker(): void {
  const c = current
  current = null
  void c?.worker.then((w) => w.terminate()).catch(() => {})
}

function scheduleStop(): void {
  clearTimeout(idleTimer)
  idleTimer = setTimeout(stopWorker, IDLE_MS)
}

function getWorker(langs: string[]): Promise<Worker> {
  clearTimeout(idleTimer)
  const key = langs.join('+')
  if (current?.key === key) return current.worker
  stopWorker()
  const worker = (async () => {
    // Erst bei Bedarf laden, hält das Hauptpaket klein.
    const { createWorker, PSM } = await import('tesseract.js')
    const base = new URL(`${import.meta.env.BASE_URL}${TESSERACT_ASSETS}`, document.baseURI).href
    const w = await createWorker(langs, undefined, {
      workerPath: `${base}worker.min.js`,
      corePath: base,
      langPath: `${base}lang`,
      logger: (m) => {
        if (m.status === 'recognizing text') onProgress?.(m.progress)
      },
    })
    await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' })
    return w
  })()
  const entry = { key, worker }
  current = entry
  // Fehlgeschlagen (z. B. offline ohne Sprachdaten): beim nächsten Mal neu versuchen.
  worker.catch(() => {
    if (current === entry) current = null
  })
  return worker
}

function langsFor(sourceLang: string, targetLang: string): string[] {
  const langs = tesseractLangs(sourceLang, targetLang)
  return langs.length ? langs : ['eng']
}

export const tesseractProvider: OcrProvider = {
  id: 'tesseract',
  warmUp(sourceLang, targetLang) {
    // Ohne WebAssembly geht die Texterkennung nicht, der Fehler kommt dann erst beim Scannen.
    if (typeof WebAssembly === 'undefined') return
    getWorker(langsFor(sourceLang, targetLang)).then(scheduleStop, () => {})
  },
  async recognize(req: ScanRequest): Promise<ScanResult> {
    onProgress = req.onProgress
    try {
      const worker = await getWorker(langsFor(req.sourceLang, req.targetLang))
      const { data } = await worker.recognize(req.image, {}, { blocks: true })
      const words: OcrWord[] = (data.blocks ?? []).flatMap((b) =>
        b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((w) => ({ text: w.text, ...w.bbox })))),
      )
      const { pairs, skipped } = wordsToPairs(words)
      return { provider: 'tesseract', words: pairs, skipped }
    } catch (e) {
      // Ein Worker mit Fehler wird nicht weiterverwendet.
      stopWorker()
      if (e instanceof ScanError) throw e
      // Ohne Service Worker (E5) kommen Kern und Sprachdaten beim ersten Mal noch aus dem Netz.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ScanError('offline')
      throw new ScanError('failed')
    } finally {
      onProgress = undefined
      scheduleStop()
    }
  },
}
