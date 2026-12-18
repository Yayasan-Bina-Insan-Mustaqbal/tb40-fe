/// <reference types="vitest/jsdom" />
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Route } from '@/routes/test/route'
import { getSubmission } from './api-client'

const state = vi.hoisted(() => ({ location: { pathname: '/test', search: { id: 'mine' } } }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

vi.mock('./api-client', () => ({ getSubmission: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: unknown) => ({ options, useSearch: () => ({ id: 'other' }) }),
  useNavigate: () => vi.fn(),
  useRouterState: ({ select }: { select: (value: typeof state) => boolean }) => select(state),
  Outlet: () => <span>Isi langkah</span>,
  Navigate: ({ search }: { search: { id: string } }) => <span>Alihkan {search.id}</span>,
}))

it('memblokir /test?id=other sebelum mengambil jawaban dan menyediakan jalan kembali', () => {
  vi.stubGlobal('localStorage', jsdom.window.localStorage)
  localStorage.clear()
  localStorage.setItem('tb40_active_submission_id', 'mine')
  const Layout = Route.options.component
  if (!Layout) throw new Error('Komponen tes tidak tersedia')
  render(<Layout />)
  expect(screen.getByRole('heading').textContent).toContain('bukan milikmu')
  expect(screen.getByRole('button', { name: 'Kembali ke laporan' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Mulai tes baru' })).toBeTruthy()
  expect(getSubmission).not.toHaveBeenCalled()
  expect(localStorage.getItem('tb40_active_submission_id')).toBe('mine')
})

it('mencegah langkah lama mengalihkan URL tujuan saat berpindah antartes', async () => {
  vi.stubGlobal('localStorage', jsdom.window.localStorage)
  localStorage.clear()
  localStorage.setItem('tb40_my_submission_ids', JSON.stringify(['other', 'mine']))
  vi.mocked(getSubmission).mockResolvedValue({ id: 'other', status: 'incomplete', next_tier: 'tier_3' })
  const Layout = Route.options.component
  if (!Layout) throw new Error('Komponen tes tidak tersedia')
  const view = render(<Layout />)
  await screen.findByText('Isi langkah')
  expect(screen.queryByText('Alihkan other')).toBeNull()
  state.location.search.id = 'other'
  view.rerender(<Layout />)
  expect(screen.getByText('Alihkan other')).toBeTruthy()
})
