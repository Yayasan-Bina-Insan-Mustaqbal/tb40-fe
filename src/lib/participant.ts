const domains = ['Karsa', 'Cipta', 'Rasa'] as const

// Categories 1–3 describe introvert energy and 4–6 extrovert energy.
// Both halves have the same Karsa, Cipta, Rasa order in calculation_v3.
export function dominantDomain(category?: { no?: string | number }) {
  const no = Number(category?.no)
  if (!Number.isInteger(no) || no < 1 || no > 6) return null
  return domains[(no - 1) % 3]
}

interface Profile {
  age?: number
  birth_date?: string
  created?: string
  timestamp?: string
}

export function participantDetails(profile?: Profile | null) {
  const date = new Date(profile?.created || profile?.timestamp || '')
  const valid = Number.isFinite(date.getTime())
  const testDate = valid ? date.toLocaleDateString('id-ID', { dateStyle: 'long' }) : undefined
  if (profile?.age && Number.isInteger(profile.age) && profile.age > 0) return { age: profile.age, testDate }
  const dob = new Date(profile?.birth_date || '')
  if (!valid || !Number.isFinite(dob.getTime()) || dob > date) return { testDate }
  let age = date.getFullYear() - dob.getUTCFullYear()
  const months = date.getMonth() - dob.getUTCMonth()
  if (months < 0 || (months === 0 && date.getDate() < dob.getUTCDate())) age--
  return { age, testDate }
}
