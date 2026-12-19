import { butterflyScores, rankScores } from '@/lib/social-energy'
import type { Ranking } from '@/lib/social-energy'

const percent = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const wingWidth = 148
const maxScore = 50 // The first ego receives half of the total energy.

export function ButterflyChart({ order, introvert }: { order: Ranking; introvert: number | null }) {
  const rows = butterflyScores(order, introvert ?? 50)
  const items = rows.flatMap(row => [row.left, row.right])
  const ranks = rankScores(items.map(item => item.score))
  const rankByScore = new Map(items.map((item, index) => [item.score, ranks[index]]))
  const leaders = items.filter(item => rankByScore.get(item.score) === 1).map(item => item.name).join(' & ')
  const runnersUp = items.filter(item => rankByScore.get(item.score) === 2).map(item => item.name).join(' & ')
  const summary = items.map(item => `${item.name} ${percent.format(item.score)}%`).join(', ')
  const preview = introvert === null

  return (
    <figure className="space-y-2">
      <figcaption className="text-center text-sm font-semibold" aria-live="polite">
        {preview ? 'Pratinjau seimbang' : 'Kategori teratas'} · {leaders}
      </figcaption>
      <svg viewBox="0 0 312 150" className="mx-auto w-full max-w-lg" role="img"
        aria-label={`${preview ? 'Pratinjau seimbang. ' : ''}Introvert di kiri, Ekstrovert di kanan. ${summary}. Kategori peringkat kedua: ${runnersUp}.`}>
        <g fill="currentColor" fontSize="12" fontWeight="700" textAnchor="middle">
          <text x="74" y="13">Introvert</text>
          <text x="238" y="13">Ekstrovert</text>
        </g>
        {rows.map(({ key, left, right }, index) => (
          <g key={key} transform={`translate(0 ${index * 42 + 36})`}>
            {[left, right].map(({ name, score }, side) => {
              const width = wingWidth * score / maxScore
              const rank = rankByScore.get(score)
              const top = rank === 1
              return (
                <g key={name} transform={`translate(${side ? 164 : 0} 0)`}>
                  <text x={side ? wingWidth : 0} textAnchor={side ? 'end' : 'start'}
                    fill="currentColor" fontWeight={top ? 800 : 500} fontSize="12">{name}</text>
                  <text x={side ? 0 : wingWidth} textAnchor={side ? 'start' : 'end'}
                    fill="var(--muted-foreground)" fontSize="10">{percent.format(score)}%</text>
                  <rect y="6" width={wingWidth} height="12" rx="4" fill="var(--muted)" />
                  <rect x={side ? 0 : wingWidth - width} y="6" width={width} height="12" rx="4"
                    fill={top ? '#FF0000' : rank === 2 ? '#FFFF00' : side ? 'var(--chart-2)' : 'var(--chart-1)'} />
                </g>
              )
            })}
          </g>
        ))}
      </svg>
    </figure>
  )
}
