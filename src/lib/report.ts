import { getShareResult, getSubmission } from './api-client'
import { browserSession, clearActiveSubmission } from './submission-session'

type ReportSearch = Record<string, string | undefined>

function hasResults(data: Record<string, unknown>) {
  return [data.result, data.halfway_report].some(
    (value) => value !== null && typeof value === 'object' && Object.keys(value).length > 0,
  )
}

function reportTarget(search: ReportSearch) {
  const hasScores = [search.t1, search.t2, search.t3, search.t4].some((score) => score !== undefined)
  // Empty parameters still describe an explicit link. Only a bare report can use the active ID.
  const requestedId = search.id ?? (hasScores ? '' : undefined)
  const { activeId, ownedId, org } = browserSession(requestedId)
  const id = requestedId ?? activeId
  return { id, ownedId, org, resumeId: activeId !== id ? activeId : null }
}

export async function loadReport(search: ReportSearch) {
  const target = reportTarget(search)
  const { id } = target
  if (!id) return { ...target, data: null }

  // The API client returns error payloads for network and HTTP failures.
  const shared = !target.ownedId ? await getShareResult(id) : null
  const useShare = shared && (!shared.id || shared.id === id) && hasResults(shared)
  const data = useShare ? shared : await getSubmission(id)
  if (!useShare && data.id !== id) return { ...target, data: null }
  if (target.ownedId && data.status === 'complete') clearActiveSubmission(id)
  return { ...target, data: hasResults(data) ? data : null }
}
