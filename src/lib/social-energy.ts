export const egos = ['karsa', 'cipta', 'rasa'] as const
export type Ego = typeof egos[number]
export type Ranking = [Ego, Ego, Ego]

export function isRanking(order: unknown): order is Ranking {
  return Array.isArray(order) && order.length === egos.length && egos.every(key => order.includes(key))
}

const draftKey = (id: string) => `tb40_ego_order:${id}`

export function loadRanking(id: string, saved: unknown): Ranking | null {
  const order = saved && typeof saved === 'object' && 'order' in saved ? saved.order : saved
  if (isRanking(order)) return order
  try {
    const draft: unknown = JSON.parse(sessionStorage.getItem(draftKey(id)) ?? 'null')
    return isRanking(draft) ? draft : null
  } catch (error) {
    console.warn('Urutan sementara tidak dapat dibaca.', error)
    return null
  }
}

export function storeRanking(id: string, order: Ranking | null) {
  try {
    if (order) sessionStorage.setItem(draftKey(id), JSON.stringify(order))
    else sessionStorage.removeItem(draftKey(id))
  } catch (error) {
    // The mounted wizard can still carry the ranking between steps.
    console.warn('Urutan sementara tidak dapat diperbarui di peramban.', error)
  }
}

const categories = {
  karsa: ['Bekerja keras', 'Mempengaruhi'],
  cipta: ['Berpikir', 'Bekerjasama'],
  rasa: ['Berperasaan', 'Melayani'],
}
const rankWeights = [0.50, 0.33, 0.17]

export type ScoreRank = 1 | 2 | null

export function rankScores(scores: number[]): ScoreRank[] {
  const distinct = [...new Set(scores)].sort((a, b) => b - a)
  return scores.map(score => {
    const index = distinct.indexOf(score)
    return index < 2 ? (index + 1) as 1 | 2 : null
  })
}

export function butterflyScores(order: Ranking, introvert: number) {
  return egos.map(key => {
    const weight = rankWeights[order.indexOf(key)]
    const [left, right] = categories[key]
    return {
      key,
      left: { name: left, score: weight * introvert },
      right: { name: right, score: weight * (100 - introvert) },
    }
  })
}
