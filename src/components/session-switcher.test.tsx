/// <reference types="vitest/jsdom" />
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { browserSession, forgetSubmission, rememberSubmission, sessionList } from '@/lib/submission-session'
import { loadSessionSummaries, sessionSummary } from '@/lib/session-summary'
import { getSubmission } from '@/lib/api-client'
import { SessionSwitcher } from './session-switcher'

const navigate = vi.hoisted(() => vi.fn())
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }))
vi.mock('@/lib/api-client', () => ({ getSubmission: vi.fn() }))

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubGlobal('localStorage', jsdom.window.localStorage)
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('pins the active session, then lists the newest 19 without discarding ownership', () => {
  for (let i = 1; i <= 23; i++) rememberSubmission(String(i))
  rememberSubmission('1')
  const rows = sessionList()
  expect(rows).toHaveLength(20)
  expect(rows[0]).toMatchObject({ id: '1', active: true })
  expect(rows.slice(1).map(row => row.id)).toEqual(Array.from({ length: 19 }, (_, i) => String(23 - i)))
  expect(browserSession('2').ownedId).toBe('2')
})

it('never adds a shared report and only marks a locally owned report after completion', () => {
  rememberSubmission('own')
  localStorage.removeItem('tb40_active_submission_id')
  expect(sessionList('foreign')).toEqual([{ id: 'own', active: false, org: undefined }])
  expect(sessionList('own')[0].active).toBe(true)
})

it('removes only the selected ID, its active pointer and local organization', () => {
  rememberSubmission('keep')
  rememberSubmission('gone', 'rumah-belajar-al-fitrah')
  forgetSubmission('gone')
  expect(browserSession('gone')).toMatchObject({ activeId: null, ownedId: null })
  expect(localStorage.getItem('tb40_submission_org:gone')).toBeNull()
  expect(sessionList().map(row => row.id)).toEqual(['keep'])
})

it('uses a neutral label for blank or anonymous profiles and distinguishes 404 from network errors', () => {
  rememberSubmission('own')
  const session = sessionList()[0]
  const data = { id: 'own', status: 'incomplete', result: { julukan: 'Hasil awal' } }
  expect(sessionSummary(session, { ...data, subject_name: '  ' })).toMatchObject({ name: 'Tanpa nama', complete: false })
  expect(sessionSummary(session, { ...data, subject_name: 'Ani', is_anonymous: true })).toMatchObject({ name: 'Tanpa nama' })
  expect(sessionSummary(session, { status: 404 }).state).toBe('missing')
  expect(sessionSummary(session, { status: 503 }).state).toBe('error')
  expect(sessionSummary(session, { ...data, id: 'foreign' }).state).toBe('error')
})

it('limits reads to three and discards results after closing', async () => {
  for (let i = 0; i < 6; i++) rememberSubmission(String(i))
  const controller = new AbortController()
  const onSummary = vi.fn()
  vi.mocked(getSubmission).mockResolvedValue({})
  const loading = loadSessionSummaries(sessionList(), controller.signal, onSummary)
  expect(getSubmission).toHaveBeenCalledTimes(3)
  controller.abort()
  await loading
  expect(getSubmission).toHaveBeenCalledTimes(3)
  expect(onSummary).not.toHaveBeenCalled()
})

function open() {
  const trigger = screen.getByRole('button', { name: 'Sesi' })
  fireEvent.keyDown(trigger, { key: 'Enter' })
}

it.each([
  ['Ani', 'adult', '/result'],
  ['Budi', 'child', '/test'],
])('fetches on demand, marks the active row and routes %s by status', async (name, id, to) => {
  rememberSubmission('adult')
  rememberSubmission('child')
  vi.mocked(getSubmission).mockImplementation(async key => key === 'adult'
    ? { id: key, type: 'tb40', subject_name: 'Ani', status: 'complete' }
    : { id: key, type: 'tb40anak', subject_name: 'Budi', status: 'incomplete', org_name: 'Sekolah' })
  render(<SessionSwitcher currentId="foreign" />)
  expect(getSubmission).not.toHaveBeenCalled()
  open()
  const menu = await screen.findByRole('menu')
  const button = await within(menu).findByRole('menuitem', { name: new RegExp(name) })
  const active = within(menu).getByRole('menuitem', { name: /Budi/ })
  expect(active.getAttribute('aria-current')).toBe('true')
  expect(active.textContent).toContain('Anak · Belum selesai')
  expect(active.textContent).toContain('Sekolah')
  expect(getSubmission).toHaveBeenCalledTimes(2)
  fireEvent.click(button)
  expect(browserSession().activeId).toBe(id)
  expect(navigate).toHaveBeenCalledWith({ to, search: { id } })
})

it('offers removal only for a missing session and keeps the active ID until a new test is created', async () => {
  rememberSubmission('missing')
  rememberSubmission('keep')
  vi.mocked(getSubmission).mockImplementation(async key => ({ status: key === 'missing' ? 404 : 500 }))
  render(<SessionSwitcher />)
  open()
  fireEvent.click(await screen.findByRole('menuitem', { name: /Hapus dari daftar/ }))
  expect(browserSession('missing').ownedId).toBeNull()
  fireEvent.click(screen.getByRole('menuitem', { name: /Mulai tes baru/ }))
  expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ to: '/', hash: 'mulai-tes' }))
  expect(browserSession().activeId).toBe('keep')
})
