import { getSubmission } from './api-client'
import { resolveOrg } from './orgs'
import type { sessionList } from './submission-session'

type Session = ReturnType<typeof sessionList>[number]
export type Summary =
  | { state: 'missing' | 'error' }
  | { state: 'ready'; name: string; version: string; complete: boolean; org?: string }

export function sessionSummary(session: Session, data: Record<string, unknown>): Summary {
  if (data.status === 404) return { state: 'missing' }
  if (data.id !== session.id || typeof data.status !== 'string') return { state: 'error' }
  const name = !data.is_anonymous && typeof data.subject_name === 'string' && data.subject_name.trim()
  return {
    state: 'ready',
    name: name || 'Tanpa nama',
    version: data.type === 'tb40anak' ? 'Anak' : 'Dewasa',
    // Incomplete Tier 3 and 4 submissions may already have preliminary results.
    complete: data.status === 'complete',
    org: resolveOrg(data, undefined, session.org).name,
  }
}

// Fetch only while open. Discard answers and private profile details after each read.
export async function loadSessionSummaries(
  sessions: Session[],
  signal: AbortSignal,
  onSummary: (id: string, summary: Summary) => void,
) {
  const queue = sessions.values()
  async function readNext() {
    for (const session of queue) {
      if (signal.aborted) return
      try {
        const data = await getSubmission(session.id, signal)
        if (!signal.aborted) onSummary(session.id, sessionSummary(session, data))
      } catch (error) {
        if (signal.aborted) return
        console.warn('Gagal memuat ringkasan sesi.', error)
        onSummary(session.id, { state: 'error' })
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, sessions.length) }, readNext))
}
