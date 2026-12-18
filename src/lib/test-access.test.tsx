/// <reference types="vitest/jsdom" />
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Route } from '@/routes/test/route'
import { getSubmission } from './api-client'

vi.mock('./api-client', () => ({ getSubmission: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: unknown) => ({ options, useSearch: () => ({ id: 'other' }) }),
  useNavigate: () => vi.fn(),
  useRouterState: () => true,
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
