import { expect, it, vi } from 'vitest'
import { getSchema } from './api-client'
import { resolveQuestionPart } from './tier3-questions'

vi.mock('./api-client', () => ({ getSchema: vi.fn() }))

const part = {
  next_tier: 'tier_3',
  questions: [{ id: 'sub_4' }, { id: 'sub_5' }, { id: 'sub_6' }],
  halfway_report: {
    preliminary_results: {
      ranked_categories: [
        { no: '2', name: 'Cerdas', score: 39 },
        { no: '5', name: 'Gaul', score: 43 },
      ],
    },
  },
}

it('mempertahankan pertanyaan API jika bagian belum selesai', async () => {
  expect(await resolveQuestionPart(part, { sub_4: 0 }, null)).toBe(part)
  expect(getSchema).not.toHaveBeenCalled()
})

it('memilih kategori berikutnya saat peringkat berubah dan API mengulang bagian yang selesai', async () => {
  const questions = [13, 14, 15].map((id) => ({
    id: `sub_${id}`, category_no: '5', text: `Pertanyaan ${id}`,
  }))
  vi.mocked(getSchema).mockResolvedValueOnce({
    tiers: { tier_3: { questions: [{ id: 'sub_4', category_no: '2' }, ...questions] } },
  })
  const profile = { type: 'tb40anak', is_observer: true, subject_name: 'Uji' }
  const next = await resolveQuestionPart(part, { sub_4: 0, sub_5: 43, sub_6: 43 }, profile)
  expect(getSchema).toHaveBeenCalledWith('tb40anak', true, 'Uji', undefined)
  expect(next.questions).toEqual(questions.map((q) => ({ ...q, default_value: 43 })))
  expect(next.part_title).toContain('Gaul')
})

it('tidak mengirim ulang bagian lama jika skema gagal dimuat', async () => {
  vi.mocked(getSchema).mockResolvedValueOnce({ success: false })
  const next = await resolveQuestionPart(part, { sub_4: 0, sub_5: 43, sub_6: 43 }, null)
  expect(next.questions).toEqual([])
})
