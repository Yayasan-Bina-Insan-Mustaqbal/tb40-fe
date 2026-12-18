import { findOrg } from './orgs'

const ACTIVE = 'tb40_active_submission_id'
const OWNED = 'tb40_my_submission_ids'
const orgKey = (id: string) => `tb40_submission_org:${id}`

function ownedIds(): string[] {
  const raw = localStorage.getItem(OWNED)
  // Only the old format lacks an ownership list. Never import a later stray active ID.
  if (raw === null) {
    const legacy = localStorage.getItem(ACTIVE)
    const ids = legacy ? [legacy] : []
    localStorage.setItem(OWNED, JSON.stringify(ids))
    return ids
  }
  try {
    const ids: unknown = JSON.parse(raw)
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string' && !!id) : []
  } catch (error) {
    console.warn('Daftar sesi tersimpan tidak valid.', error)
    return []
  }
}

export function saveSessionOrg(id: string, org: string | null) {
  if (org === null) localStorage.removeItem(orgKey(id))
  else if (findOrg(org)) localStorage.setItem(orgKey(id), org)
}

export function rememberSubmission(id: string, org?: string) {
  const ids = ownedIds()
  if (!ids.includes(id)) localStorage.setItem(OWNED, JSON.stringify([...ids, id]))
  if (org) saveSessionOrg(id, org)
  localStorage.setItem(ACTIVE, id)
}

export function clearActiveSubmission(id: string) {
  if (localStorage.getItem(ACTIVE) === id) localStorage.removeItem(ACTIVE)
}

// Older clients cleared ACTIVE at Tier 3 completion and never restored it
// when starting precision. Check at most the most recently created owned ID.
export function resumeCandidate() {
  try {
    const active = browserSession().activeId
    return active ?? ownedIds().at(-1) ?? null
  } catch {
    return null
  }
}

export function browserSession(requestedId?: string) {
  try {
    const ids = new Set(ownedIds())
    const active = localStorage.getItem(ACTIVE)
    const activeId = active && ids.has(active) ? active : null
    const id = requestedId ?? activeId
    const ownedId = id && ids.has(id) ? id : null
    const org = ownedId ? findOrg(localStorage.getItem(orgKey(ownedId)))?.slug : undefined
    return { activeId, ownedId, org }
  } catch (error) {
    // Public reports remain readable when browser storage is disabled.
    console.warn('Penyimpanan sesi tidak tersedia.', error)
    return { activeId: null, ownedId: null, org: undefined }
  }
}

// OWNED is in creation order. Limit the menu, never truncate ownership history.
export function sessionList(currentId?: string | null) {
  const ids = new Set(ownedIds().reverse())
  const stored = localStorage.getItem(ACTIVE)
  const active = stored && ids.has(stored) ? stored : currentId && ids.has(currentId) ? currentId : null
  if (active) ids.delete(active)
  return (active ? [active, ...ids] : [...ids]).slice(0, 20).map(id => ({
    id, active: id === active, org: findOrg(localStorage.getItem(orgKey(id)))?.slug,
  }))
}

export function forgetSubmission(id: string) {
  localStorage.setItem(OWNED, JSON.stringify(ownedIds().filter(item => item !== id)))
  clearActiveSubmission(id)
  saveSessionOrg(id, null)
}
