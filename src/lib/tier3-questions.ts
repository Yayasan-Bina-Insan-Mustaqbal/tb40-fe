import { getSchema } from './api-client'
import type { WizardSubmission } from './wizard-context'

interface Category {
  no: string
  name: string
  score: number
}

interface Question {
  id: string
  category_no: string
  text: string
}

// The API can re-rank categories after each part and return a completed
// category at the next index. Keep its order and scores, skipping answered IDs.
export async function resolveQuestionPart(
  part: WizardSubmission,
  answers: Record<string, number>,
  profile: WizardSubmission | null,
  signal?: AbortSignal,
) {
  if (part.next_tier !== 'tier_3' || !part.questions?.length ||
      part.questions.some((question) => !Object.hasOwn(answers, question.id))) {
    return part
  }

  const schema = await getSchema(
    profile?.type === 'tb40anak' ? 'tb40anak' : 'tb40',
    Boolean(profile?.is_observer),
    profile?.subject_name,
    signal,
  )
  const questions: Question[] = schema?.tiers?.tier_3?.questions ?? []
  const ranked: Category[] = part.halfway_report?.preliminary_results?.ranked_categories ?? []
  for (const category of ranked) {
    const pending = questions.filter((q) =>
      String(q.category_no) === String(category.no) && !Object.hasOwn(answers, q.id),
    )
    if (pending.length) {
      return {
        ...part,
        part_title: `Pendalaman Indikator Bakat (${category.name})`,
        questions: pending.map((q) => ({ ...q, default_value: category.score })),
      }
    }
  }

  // Let the wizard offer a reload instead of submitting the same answers.
  return { ...part, questions: [] }
}
