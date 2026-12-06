// Ältere iPhones (Safari vor 16.4) kennen @layer, oklch und dvh nicht und zeigen die App sonst ungestaltet.
// Das fertige CSS wird deshalb nach dem Build mit Ersatzregeln für diese Browser ergänzt.
import postcss, { type AtRule, type Plugin as PostcssPlugin, type Rule } from 'postcss'
import postcssPresetEnv from 'postcss-preset-env'
import type { Plugin } from 'vite'

export const LEGACY_BROWSERS = ['ios_saf >= 14', 'safari >= 14', 'chrome >= 90', 'samsung >= 15', 'firefox >= 90']

// 100dvh → zusätzlich 100vh davor, damit alte Browser eine Höhe haben.
const dvhFallback: PostcssPlugin = {
  postcssPlugin: 'dvh-fallback',
  Declaration(decl) {
    if (decl.prop.startsWith('--') || !/\d(dvh|svh|lvh)\b/.test(decl.value)) return
    const value = decl.value.replace(/(\d)(dvh|svh|lvh)\b/g, '$1vh')
    const prev = decl.prev()
    if (prev?.type === 'decl' && prev.prop === decl.prop && prev.value === value) return
    decl.cloneBefore({ value })
  },
}

// Farbverläufe „to right in oklab“ kennen alte Browser nicht und verwerfen dann den ganzen Verlauf.
// Ohne Farbraum als Grundwert, mit Farbraum nur wo unterstützt.
const GRADIENT_SUPPORTS = '(background-image: linear-gradient(in oklab, red, red))'
const gradientFallback: PostcssPlugin = {
  postcssPlugin: 'gradient-fallback',
  Declaration(decl) {
    if (decl.prop !== '--tw-gradient-position' || !/\sin\s+[a-z]/.test(decl.value)) return
    if (decl.parent?.parent?.type === 'atrule' && /linear-gradient\(in /.test((decl.parent.parent as AtRule).params)) return
    const rule = decl.parent as Rule
    const supports = postcss.atRule({ name: 'supports', params: GRADIENT_SUPPORTS })
    supports.append(rule.clone({ nodes: [] }).append(decl.clone()))
    rule.after(supports)
    decl.value = decl.value.replace(/\s+in\s+[a-z-]+(\s+(shorter|longer|increasing|decreasing)\s+hue)?/, '').trim() || 'to bottom'
  },
}

// Browser, die oklch kennen, sollen immer die Original-Farbe nutzen, nicht den sRGB-Ersatz
// (der wirkt auf Bildschirmen ohne P3 etwas blasser). Dazu die P3-Abfrage im oklab-Block auflösen.
const keepModernColors: PostcssPlugin = {
  postcssPlugin: 'keep-modern-colors',
  OnceExit(root) {
    root.walkAtRules('supports', (supports) => {
      if (!/color:\s*oklab\(/.test(supports.params)) return
      supports.walkAtRules('media', (media) => {
        if (/color-gamut:\s*p3/.test(media.params) && media.nodes) media.replaceWith(media.nodes)
      })
    })
  },
}

export function legacyCss(): Plugin {
  const processor = postcss([
    postcssPresetEnv({ browsers: LEGACY_BROWSERS, preserve: true }),
    dvhFallback,
    gradientFallback,
    keepModernColors,
  ])
  return {
    name: 'legacy-css',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== 'asset' || !file.fileName.endsWith('.css')) continue
        const result = await processor.process(String(file.source), { from: undefined })
        file.source = result.css
      }
    },
  }
}
