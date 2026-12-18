import { scoreBand } from '@/lib/score-scale'
import { ScoreLegend } from './score-legend'

interface RankedCategory {
  no: string | number
  name: string
  score: number
}

// Use the same scalable bars on paper and screen. Values and long labels
// stay outside the coloured area, including at 100% and on narrow screens.
export function DomainChart({ rankedCategories }: { rankedCategories: RankedCategory[] }) {
  return (
    <>
      <ScoreLegend />
      <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
        {['Introvert', 'Extrovert'].map((label, index) => (
          <section key={label} className="space-y-3 text-sm">
            <h4 className="font-bold">{label}</h4>
            {[1, 2, 3].map(n => {
              const item = rankedCategories.find(c => Number(c.no) === n + index * 3)
              if (!item) return null
              const { name, score } = item
              const { label: level, color } = scoreBand(score)
              return (
                <div key={name} title={`${name} · ${score}% · ${level}`}>
                  <div className="flex justify-between gap-2">
                    <span>{name}</span>
                    <strong>{score}%</strong>
                  </div>
                  <div className="mt-1 rounded border border-muted-foreground bg-muted" aria-hidden>
                    <div className="score-color h-3 rounded-sm border-r border-foreground"
                      style={{ width: `${Math.min(100, Math.max(0, score))}%`, backgroundColor: color }} />
                  </div>
                </div>
              )
            })}
          </section>
        ))}
      </div>
    </>
  )
}
