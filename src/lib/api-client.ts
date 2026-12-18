/**
 * API client for API TB40 (v0.3 Adaptive Assessment & Persistence Engine)
 */

const API_BASE_URL = typeof window === 'undefined'
  ? process.env.VITE_API_URL || 'http://localhost:4040'
  : (import.meta.env.VITE_API_URL || '')

/**
 * Normalize raw API response to ensure `result` key is always present.
 * Backend sends `result` (primary) and `results` (back-compat); this ensures FE always reads `result`.
 */
export function normalizeSubmissionPayload(raw: Record<string, any> | null): Record<string, any> {
  if (!raw || typeof raw !== 'object') return {}
  const normalized = { ...raw }
  // Normalize result/results dual key
  if (normalized.result === undefined && normalized.results !== undefined) {
    normalized.result = normalized.results
  }
  return normalized
}

export interface SubmissionPayload {
  is_anonymous?: boolean
  type?: 'tb40' | 'tb40anak'
  subject_name?: string
  birth_date?: string
  age?: number
  is_observer?: boolean
  event_id?: string
  org_id?: string
}

export interface ProfileUpdatePayload {
  org_id?: string | null
  subject_name: string
  birth_date?: string
  age?: number
  is_observer?: boolean
}

export interface ContactUpdatePayload {
  email?: string
  phone?: string
}

export interface EvaluatePayload {
  sequence_number?: number
  answers?: Record<string, any>
  request_precision?: boolean
  is_anonymous?: boolean
}

async function submissionResponse(response: Response): Promise<ReturnType<typeof normalizeSubmissionPayload>> {
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    return {
      success: false,
      status: response.status,
      error: body?.error,
      current_sequence: body?.current_sequence,
      retry_after: Number(response.headers.get('retry-after')),
    }
  }
  return normalizeSubmissionPayload(body)
}

export function submissionError(response: { status?: unknown; error?: unknown; retry_after?: unknown }) {
  if (response.status === 409) return 'Sesi berubah di tab lain. Tutup tab lainnya lalu coba lagi.'
  if (response.status === 429) {
    const seconds = Number(response.retry_after)
    return seconds > 0
      ? `Batas permintaan tercapai. Coba lagi dalam ${Math.ceil(seconds / 60)} menit.`
      : 'Batas permintaan tercapai. Tunggu beberapa saat lalu coba lagi.'
  }
  if (response.status === 404) return 'Sesi tidak ditemukan atau sudah kedaluwarsa.'
  if (response.error === 'Network connection failed') return 'Tidak dapat terhubung. Periksa koneksi internet lalu coba lagi.'
  if (response.status === 400 && typeof response.error === 'string') return response.error
  if (typeof response.status === 'number') return `Server mengembalikan HTTP ${response.status}. Silakan coba lagi.`
  return 'Respons server tidak lengkap. Silakan coba lagi.'
}

/**
 * Initialize a new submission session (Anonymous or Profiled)
 */
export async function createSubmission(payload: SubmissionPayload = { is_anonymous: true }) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v0.3/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return await submissionResponse(res)
  } catch (error) {
    console.error('Failed to create submission:', error)
    return { success: false, error: 'Network connection failed' }
  }
}

/**
 * Fetch a submission state by ID
 */
export async function getSubmission(submissionId: string, signal?: AbortSignal) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v0.3/submissions/${encodeURIComponent(submissionId)}`, { signal })
    return await submissionResponse(res)
  } catch (error) {
    if (signal?.aborted) throw error
    console.error(`Failed to fetch submission ${submissionId}:`, error)
    return { success: false, error: 'Network connection failed' }
  }
}

/**
 * Debounced step evaluation & auto-save
 */
export async function evaluateStep(submissionId: string, payload: EvaluatePayload) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v0.3/submissions/${encodeURIComponent(submissionId)}/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return await submissionResponse(res)
  } catch (error) {
    console.error(`Failed to evaluate step for ${submissionId}:`, error)
    return { success: false, error: 'Network connection failed' }
  }
}

/**
 * Update profile details (Unlocking Tier 3)
 */
export async function updateProfile(submissionId: string, payload: ProfileUpdatePayload) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v0.3/submissions/${encodeURIComponent(submissionId)}/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}))
      console.error(`updateProfile ${submissionId} HTTP ${res.status}:`, errBody)
      return { success: false, error: errBody.error || `HTTP ${res.status}`, status: res.status }
    }
    return normalizeSubmissionPayload(await res.json())
  } catch (error) {
    console.error(`Failed to update profile for ${submissionId}:`, error)
    return { success: false, error: 'Network connection failed' }
  }
}

/**
 * Post-report contact info enrichment
 */
export async function updateContact(submissionId: string, payload: ContactUpdatePayload) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v0.3/submissions/${encodeURIComponent(submissionId)}/contact`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return await res.json()
  } catch (error) {
    console.error(`Failed to update contact for ${submissionId}:`, error)
    return { success: false, error: 'Network connection failed' }
  }
}

/**
 * Fetch public share result payload
 */
export async function getShareResult(submissionId: string) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v0.3/submissions/${encodeURIComponent(submissionId)}/share`)
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}))
      console.error(`getShareResult ${submissionId} HTTP ${res.status}:`, errBody)
      return { success: false, error: errBody.error || `HTTP ${res.status}`, status: res.status }
    }
    return normalizeSubmissionPayload(await res.json())
  } catch (error) {
    console.error(`Failed to fetch share result for ${submissionId}:`, error)
    return { success: false, error: 'Network connection failed' }
  }
}

/**
 * Fetch dynamic question schema for assessment version
 */
export async function getSchema(type: 'tb40' | 'tb40anak' = 'tb40', isObserver: boolean = false, subjectName: string = '', signal?: AbortSignal) {
  try {
    const params = new URLSearchParams()
    if (isObserver) params.set('is_observer', 'true')
    if (subjectName) params.set('subject_name', subjectName)
    const qs = params.toString()
    const url = `${API_BASE_URL}/api/v0.3/${type}/schema${qs ? '?' + qs : ''}`

    const res = await fetch(url, { signal })
    return await res.json()
  } catch (error) {
    if (signal?.aborted) throw error
    console.error(`Failed to fetch schema for ${type}:`, error)
    return { success: false, error: 'Network connection failed' }
  }
}

/**
 * Event admin batch export of all submissions for an event
 */
export async function getEventSubmissions(eventId: string) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v0.3/events/${encodeURIComponent(eventId)}/submissions`)
    return await res.json()
  } catch (error) {
    console.error(`Failed to fetch submissions for event ${eventId}:`, error)
    return { success: false, error: 'Network connection failed' }
  }
}
