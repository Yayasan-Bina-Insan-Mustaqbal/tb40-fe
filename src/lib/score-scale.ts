// Keep the five score colours identical to calculation_v3.getKekuatanAndColor.
// Rank is a zero-based position scaled to the interval [0, 100].
const levels = [
  ['Sangat Kuat', 'var(--score-highest)', 80, 15],
  ['Kuat', 'var(--score-high)', 60, 35],
  ['Sedang', 'var(--score-medium)', 40, 55],
  ['Lemah', 'var(--score-low)', 20, 75],
  ['Sangat Lemah', 'var(--score-lowest)', 0, 100],
] as const

export const bands = levels.map(([label, color, lower, rankMax], i) => ({
  label, color, lower, rankMax,
  scoreRange: `${lower ? '>' + lower : '0'}–${i ? levels[i - 1][2] : 100}%`,
  rankRange: `${i ? '>' + levels[i - 1][3] : '0'}–${rankMax}%`,
}))

export function scoreBand(score: number) {
  return bands.find(b => score > b.lower) ?? bands[bands.length - 1]
}

export function rankBand(index: number, total: number) {
  const position = index * 100 / Math.max(1, total - 1)
  return bands.find(b => position <= b.rankMax) ?? bands[bands.length - 1]
}

type Entry = { no?: string | number; score?: number }
export interface Structure {
  introvert_pct?: number
  extrovert_pct?: number
  tier2_scores?: { karsa?: number; cipta?: number; rasa?: number }
  ranked_categories?: Entry[]
  ranked_subgroups_18?: Entry[]
  pillars_40?: Entry[]
}

export function structureColors(result: Structure, ranked: boolean) {
  const colors = new Map<string, string>()
  const tier2 = result.tier2_scores
  const groups: [number, Entry[]][] = [
    [2, [{ score: result.introvert_pct }, { score: result.extrovert_pct }]],
    [3, [{ score: tier2?.karsa }, { score: tier2?.cipta }, { score: tier2?.rasa }]],
    [6, result.ranked_categories ?? []],
    [18, result.ranked_subgroups_18 ?? []],
    [40, result.pillars_40 ?? []],
  ]
  for (const [size, items] of groups) {
    // The template uses natural slot numbers even when the API returns sorted rows.
    const rows = items.flatMap(({ no, score }, i) =>
      typeof score === 'number' && Number.isFinite(score) ? [{ slot: Number(no ?? i + 1), score }] : []
    )
    if (ranked) rows.sort((a, b) => b.score - a.score || a.slot - b.slot)
    rows.forEach(({ slot, score }, rank) => {
      const band = ranked ? rankBand(rank, rows.length) : scoreBand(score)
      colors.set(`tb40.result.[${size}].[${slot - 1}].${ranked ? 'rankColor' : 'color'}`, band.color)
    })
  }
  return colors
}
