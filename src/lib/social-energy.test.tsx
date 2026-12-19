/// <reference types="vitest/jsdom" />
// @vitest-environment jsdom
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { routeTree } from '@/routeTree.gen'
import { evaluateStep, getSubmission } from './api-client'
import { butterflyScores, loadRanking, rankScores, storeRanking } from './social-energy'
import type { Ranking } from './social-energy'

vi.mock('@/routes/__root', async () => {
  const { createRootRoute } = await import('@tanstack/react-router')
  return { Route: createRootRoute() }
})
vi.mock(import('./api-client'), async importOriginal => ({
  ...await importOriginal(),
  getSubmission: vi.fn(),
  evaluateStep: vi.fn(),
}))

const order: Ranking = ['rasa', 'karsa', 'cipta']
const save = () => screen.getByRole('button', { name: 'Simpan & Lanjutkan' })
const balance = () => screen.getByRole('button', { name: 'Pilih seimbang (50%)' })

beforeEach(() => {
  vi.stubGlobal('localStorage', jsdom.window.localStorage)
  vi.stubGlobal('sessionStorage', jsdom.window.sessionStorage)
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('ResizeObserver', class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  })
  localStorage.setItem('tb40_active_submission_id', 'mine')
})

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

function openWizard(data = {}, path = '/test') {
  vi.mocked(getSubmission).mockResolvedValue({
    id: 'mine', next_tier: 'tier_1', sequence_number: 3, ...data,
  })
  const history = createMemoryHistory({ initialEntries: [`${path}?id=mine`] })
  const router = createRouter({ routeTree, history })
  render(<RouterProvider router={router} />)
}

it('mengalikan bobot urutan dengan energi setiap sisi untuk keenam kategori', () => {
  const scores = butterflyScores(order, 80)
  expect(scores.map(row => [row.left.name, row.right.name])).toEqual([
    ['Bekerja keras', 'Mempengaruhi'], ['Berpikir', 'Bekerjasama'], ['Berperasaan', 'Melayani'],
  ])
  expect(scores.flatMap(row => [row.left.score, row.right.score]))
    .toEqual([26.4, 6.6, 13.6, 3.4, 40, 10].map(n => expect.closeTo(n)))
})

it('memberi peringkat 2 pada skor tertinggi berikutnya dan menangani seri', () => {
  expect(rankScores([40, 40, 26.4, 13.6, 10, 6.6])).toEqual([1, 1, 2, null, null, null])
  expect(rankScores([40, 26.4, 26.4, 13.6, 10, 6.6])).toEqual([1, 2, 2, null, null, null])
  const balanced = butterflyScores(order, 50).flatMap(row => [row.left.score, row.right.score])
  expect(rankScores(balanced)).toEqual([2, 2, null, null, 1, 1])
})

it('memisahkan draf tiap sesi dan mengutamakan jawaban lama dari server', () => {
  storeRanking('mine', order)
  expect(loadRanking('other', undefined)).toBeNull()
  expect(loadRanking('mine', undefined)).toEqual(order)
  expect(loadRanking('mine', { order: ['cipta', 'karsa', 'rasa'] })).toEqual(['cipta', 'karsa', 'rasa'])
  expect(loadRanking('other', ['rasa', 'rasa', 'karsa'])).toBeNull()
})

it('meminta urutan sebelum energi, mengubah grafik, lalu menyimpan sekali dan membuka profil', async () => {
  vi.mocked(evaluateStep).mockResolvedValue({ saved: true, next_tier: 'profile_required' })
  openWizard()
  const next = await screen.findByRole('button', { name: 'Lanjut ke Energi Sosial' })
  expect(next.hasAttribute('disabled')).toBe(true)
  expect(screen.queryByRole('slider')).toBeNull()
  for (const name of [/Hati/, /Fisik/, /Akal/]) {
    fireEvent.click(screen.getByRole('button', { name }))
  }
  fireEvent.click(next)
  const slider = await screen.findByRole('slider', { name: 'Energi sosial' })
  expect(evaluateStep).not.toHaveBeenCalled()
  expect(save().hasAttribute('disabled')).toBe(true)
  expect(slider.getAttribute('aria-valuetext')).toBe('Geser untuk memilih')
  expect(screen.getByText('‹')).toBeTruthy()
  fireEvent.change(slider, { target: { value: '80' } })
  expect(screen.queryByText('‹')).toBeNull()
  expect(slider.getAttribute('aria-valuetext')).toBe('Introvert 20%, Ekstrovert 80%')
  const chart = screen.getByRole('img', { name: /Melayani 40%/ })
  expect(chart.querySelectorAll('[fill="#FF0000"]')).toHaveLength(1)
  expect(chart.querySelectorAll('[fill="#FFFF00"]')).toHaveLength(1)
  expect(chart.getAttribute('aria-label')).toContain('Kategori peringkat kedua: Mempengaruhi')
  expect(screen.getByText('Kategori teratas · Melayani')).toBeTruthy()
  fireEvent.click(save())
  await screen.findByRole('dialog')
  expect(evaluateStep).toHaveBeenCalledExactlyOnceWith('mine', {
    sequence_number: 4, answers: { tier_1: { introvert: 20, extrovert: 80 }, tier_2: order },
  })
  expect(loadRanking('mine', undefined)).toBeNull()
})

it('menerima pilihan seimbang eksplisit pada mode anak dan mempertahankan draf saat gagal', async () => {
  storeRanking('mine', order)
  vi.mocked(evaluateStep).mockResolvedValue({ status: 409 })
  openWizard({ type: 'tb40anak' })
  await screen.findByRole('slider', { name: 'Gaya mengisi energi diri' })
  expect(save().hasAttribute('disabled')).toBe(true)
  fireEvent.click(balance())
  expect(screen.getByText('Kategori teratas · Berperasaan & Melayani')).toBeTruthy()
  const chart = screen.getByRole('img', { name: /Berperasaan 25%/ })
  expect(chart.querySelectorAll('[fill="#FF0000"]')).toHaveLength(2)
  expect(chart.querySelectorAll('[fill="#FFFF00"]')).toHaveLength(2)
  expect(chart.getAttribute('aria-label')).toContain('Kategori peringkat kedua: Bekerja keras & Mempengaruhi')
  fireEvent.click(save())
  await screen.findByRole('alert')
  expect(evaluateStep).toHaveBeenCalledExactlyOnceWith('mine', {
    sequence_number: 4, answers: { tier_1: { introvert: 50, extrovert: 50 }, tier_2: order },
  })
  expect(loadRanking('mine', undefined)).toEqual(order)
})

it('memulihkan tautan lama tier_2 tanpa menimpa tier_1 dan meneruskan pertanyaan tier_3', async () => {
  vi.mocked(evaluateStep).mockResolvedValue({
    saved: true, next_tier: 'tier_3', questions: [{ id: 'a', text: 'Pertanyaan pertama' }],
  })
  openWizard({ next_tier: 'tier_2', answers: { tier_1: { introvert: 0, extrovert: 100 } } }, '/test/step-2')
  await screen.findByRole('button', { name: /Hati/ })
  for (const name of [/Hati/, /Fisik/, /Akal/]) fireEvent.click(screen.getByRole('button', { name }))
  fireEvent.click(screen.getByRole('button', { name: 'Lanjut ke Energi Sosial' }))
  expect((await screen.findByRole('slider')).getAttribute('aria-valuetext')).toBe('Introvert 0%, Ekstrovert 100%')
  fireEvent.click(save())
  await screen.findByText('Pertanyaan pertama')
  expect(evaluateStep).toHaveBeenCalledExactlyOnceWith('mine', {
    sequence_number: 4, answers: { tier_2: order },
  })
})
