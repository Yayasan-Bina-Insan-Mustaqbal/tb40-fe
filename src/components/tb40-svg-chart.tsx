import { useState, useEffect, useMemo } from 'react'

import { structureColors } from '@/lib/score-scale'
import type { Structure } from '@/lib/score-scale'

interface SvgChartProps {
  result: Structure
  template?: 'tb40.svg' | 'tb40byRank.svg'
  className?: string
}

export function Tb40SvgChart({ result, template = 'tb40byRank.svg', className }: SvgChartProps) {
  const [rawSvg, setRawSvg] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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

  const renderedSvg = useMemo(() => {
    if (!rawSvg) return null
    const colors = structureColors(result, template === 'tb40byRank.svg')
    // The template already sets fill-opacity on the two backdrop rectangles.
    // A hex alpha suffix ("aa") is invalid after a CSS variable.
    return rawSvg.replace(/fill="\{\{([^}]+)\}\}(?:aa)?"/g, (_, key: string) => {
      const color = colors.get(key)
      return color ? `fill="${color}"` : 'fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="10 8"'
    })
  }, [rawSvg, result, template])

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
      className={`structure-diagram ${className ?? ''}`}
      role="img"
      aria-label="Struktur bakat dari energi sosial hingga 40 pilar"
      dangerouslySetInnerHTML={{ __html: renderedSvg }}
    />
  )
}
