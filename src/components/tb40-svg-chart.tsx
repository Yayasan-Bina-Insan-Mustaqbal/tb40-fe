import { useState, useEffect, useMemo } from 'react'

interface SvgChartProps {
  result: Record<string, any>
  template?: 'tb40.svg' | 'tb40byRank.svg'
  className?: string
  forceLight?: boolean
}

function scoreToColor(score: number): string {
  if (score > 80) return 'rgb(255, 100, 100)'
  if (score > 60) return 'rgb(255, 225, 98)'
  if (score > 40) return 'rgb(145, 196, 131)'
  if (score > 20) return 'rgb(187, 187, 187)'
  return 'rgb(136, 136, 136)'
}

function rankToColor(rank: number, total: number): string {
  const ratio = rank / Math.max(1, total - 1)
  if (ratio <= 0.15) return 'rgb(255, 100, 100)'
  if (ratio <= 0.35) return 'rgb(255, 225, 98)'
  if (ratio <= 0.55) return 'rgb(145, 196, 131)'
  if (ratio <= 0.75) return 'rgb(187, 187, 187)'
  return 'rgb(136, 136, 136)'
}

function buildColorMap(result: Record<string, any>, isRankMode: boolean): Record<string, string> {
  const map: Record<string, string> = {}
  const suffix = isRankMode ? 'rankColor' : 'color'

  // Group 2: Introvert / Extrovert
  const introScore = result?.introvert_pct ?? 50
  const extroScore = result?.extrovert_pct ?? 50
  map[`tb40.result.[2].[0].${suffix}`] = isRankMode ? rankToColor(introScore > extroScore ? 0 : 1, 2) : scoreToColor(introScore)
  map[`tb40.result.[2].[1].${suffix}`] = isRankMode ? rankToColor(introScore > extroScore ? 1 : 0, 2) : scoreToColor(extroScore)

  // Group 3: Karsa / Cipta / Rasa
  const t2Scores = result?.tier2_scores || {}
  const t2Keys = ['karsa', 'cipta', 'rasa']
  const t2Sorted = t2Keys
    .map((k, i) => ({ key: k, idx: i, score: t2Scores[k] ?? 50 }))
    .sort((a, b) => b.score - a.score)
  t2Keys.forEach((key, i) => {
    const score = t2Scores[key] ?? 50
    if (isRankMode) {
      const rank = t2Sorted.findIndex((s) => s.key === key)
      map[`tb40.result.[3].[${i}].${suffix}`] = rankToColor(rank, 3)
    } else {
      map[`tb40.result.[3].[${i}].${suffix}`] = scoreToColor(score)
    }
  })

  // Group 6: 6 Domain categories
  const cats = result?.ranked_categories || []
  if (isRankMode) {
    const sorted = [...cats].sort((a: any, b: any) => (b.score ?? 0) - (a.score ?? 0))
    for (let i = 0; i < 6; i++) {
      const cat = cats[i]
      if (!cat) continue
      const rank = sorted.findIndex((s: any) => s.no === cat.no || s.id === cat.id)
      map[`tb40.result.[6].[${i}].${suffix}`] = rankToColor(rank >= 0 ? rank : i, 6)
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const cat = cats[i]
      map[`tb40.result.[6].[${i}].${suffix}`] = cat?.color || scoreToColor(cat?.score ?? 0)
    }
  }

  // Group 18: 18 Subgroups
  const sub18 = result?.ranked_subgroups_18 || []
  if (isRankMode) {
    const sorted18 = [...sub18].sort((a: any, b: any) => (b.score ?? 0) - (a.score ?? 0))
    for (let i = 0; i < 18; i++) {
      const sub = sub18[i]
      if (!sub) continue
      const rank = sorted18.findIndex((s: any) => s.id === sub.id || s.no === sub.no)
      map[`tb40.result.[18].[${i}].${suffix}`] = rankToColor(rank >= 0 ? rank : i, 18)
    }
  } else {
    for (let i = 0; i < 18; i++) {
      const sub = sub18[i]
      map[`tb40.result.[18].[${i}].${suffix}`] = sub?.color || scoreToColor(sub?.score ?? 0)
    }
  }

  // Group 40: 40 Pillars
  const pillars = result?.pillars_40 || []
  if (isRankMode) {
    const sorted40 = [...pillars].sort((a: any, b: any) => (b.score ?? 0) - (a.score ?? 0))
    for (let i = 0; i < 40; i++) {
      const p = pillars[i]
      if (!p) continue
      const rank = sorted40.findIndex((s: any) => s.id === p.id)
      map[`tb40.result.[40].[${i}].${suffix}`] = rankToColor(rank >= 0 ? rank : i, 40)
    }
  } else {
    for (let i = 0; i < 40; i++) {
      const p = pillars[i]
      map[`tb40.result.[40].[${i}].${suffix}`] = p?.color || scoreToColor(p?.score ?? 0)
    }
  }

  return map
}

function replaceTemplateVars(svg: string, colorMap: Record<string, string>): string {
  return svg.replace(/\{\{([^}]+)\}\}/g, (_match, key) => {
    return colorMap[key] || '#bbbbbb'
  })
}

function adaptForDarkMode(svg: string, isDark: boolean): string {
  if (!isDark) return svg

  let adapted = svg
  // Replace white background rect
  adapted = adapted.replace(/fill="#fff"/g, 'fill="#1e293b"')
  adapted = adapted.replace(/fill="white"/g, 'fill="#1e293b"')
  // Dark text → light text (covers #000, #000000, black)
  adapted = adapted.replace(/fill="#000000"/g, 'fill="#e2e8f0"')
  adapted = adapted.replace(/fill="#000"/g, 'fill="#e2e8f0"')
  adapted = adapted.replace(/fill="black"/g, 'fill="#e2e8f0"')
  // Dark gray / muted text → lighter
  adapted = adapted.replace(/fill="#333[^"]*"/g, 'fill="#cbd5e1"')
  adapted = adapted.replace(/fill="#444[^"]*"/g, 'fill="#94a3b8"')
  adapted = adapted.replace(/fill="#555[^"]*"/g, 'fill="#94a3b8"')
  // Blue-gray text (#838fc4) → lighter blue-gray
  adapted = adapted.replace(/fill="#838fc4"/g, 'fill="#a5b4fc"')
  // Strokes — dark text
  adapted = adapted.replace(/stroke="#000000"/g, 'stroke="#e2e8f0"')
  adapted = adapted.replace(/stroke="#000"/g, 'stroke="#e2e8f0"')
  adapted = adapted.replace(/stroke="#333[^"]*"/g, 'stroke="#94a3b8"')
  // Blue-gray strokes (icon lines, arrows)
  adapted = adapted.replace(/stroke="#838fc4"/g, 'stroke="#a5b4fc"')
  // Icon paths with fill-rule="nonzero" but NO fill attribute → add light fill
  adapted = adapted.replace(/<path((?:(?!fill=)[^>])*)(fill-rule="nonzero")/g, '<path$1fill="#e2e8f0" $2')
  // Circles with no fill → add light fill
  adapted = adapted.replace(/<circle((?!fill=)[^>]*?)\/>/g, '<circle$1 fill="#e2e8f0"/>')
  // Catch any remaining <path> without fill or fill= (icon paths without fill-rule)
  adapted = adapted.replace(/<path((?:(?!fill=|fill-rule=)[^>])*)(fill-rule="(?!nonzero))/g, '<path$1fill="#e2e8f0" $2')
  return adapted
}

export function Tb40SvgChart({ result, template = 'tb40byRank.svg', className, forceLight }: SvgChartProps) {
  const [rawSvg, setRawSvg] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  )
  const isRankMode = template === 'tb40byRank.svg'

  // Watch for theme changes
  useEffect(() => {
    const el = document.documentElement
    const observer = new MutationObserver(() => {
      setIsDark(el.classList.contains('dark'))
    })
    observer.observe(el, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    fetch(`/templates/${template}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Template ${template} not found`)
        return res.text()
      })
      .then((text) => {
        if (!cancelled) {
          setRawSvg(text)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message)
          setLoading(false)
        }
      })

    return () => { cancelled = true }
  }, [template])

  const colorMap = useMemo(() => buildColorMap(result, isRankMode), [result, isRankMode])

  const renderedSvg = useMemo(() => {
    if (!rawSvg) return null
    // The templates append hex alpha to the two backdrop fills. RGB values
    // already have fill-opacity on those rectangles, so omit the suffix on paper.
    const source = forceLight ? rawSvg.replaceAll('}}aa', '}}') : rawSvg
    const filled = replaceTemplateVars(source, colorMap)
    return adaptForDarkMode(filled, isDark && !forceLight)
  }, [rawSvg, colorMap, isDark, forceLight])

  if (loading) {
    return (
      <div className={`flex items-center justify-center p-8 ${className || ''}`}>
        <div className="text-muted-foreground text-sm">Memuat grafik SVG...</div>
      </div>
    )
  }

  if (error || !renderedSvg) {
    return (
      <div className={`flex items-center justify-center p-8 ${className || ''}`}>
        <div className="text-muted-foreground text-sm">Grafik SVG tidak tersedia</div>
      </div>
    )
  }

  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: renderedSvg }}
    />
  )
}
