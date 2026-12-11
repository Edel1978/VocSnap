// Neue Sprachen hier ergänzen. speech = Sprachcode für die Sprachausgabe, color = Kennfarbe in Listen.
export const LANGUAGES = [
  { code: 'en', label: 'Englisch', speech: 'en-GB', color: '#6366F1' },
  { code: 'fr', label: 'Französisch', speech: 'fr-FR', color: '#EC4899' },
  { code: 'es', label: 'Spanisch', speech: 'es-ES', color: '#F59E0B' },
  { code: 'it', label: 'Italienisch', speech: 'it-IT', color: '#0EA5E9' },
  // Für Latein gibt es keine eigene Stimme, die italienische liest es am ehesten passend.
  { code: 'la', label: 'Latein', speech: 'it-IT', color: '#A855F7' },
  { code: 'tr', label: 'Türkisch', speech: 'tr-TR', color: '#EF4444' },
  { code: 'de', label: 'Deutsch', speech: 'de-DE', color: '#10B981' },
] as const

export function languageLabel(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.label ?? code
}

export function speechLang(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.speech ?? code
}

export function languageColor(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.color ?? '#6366F1'
}
