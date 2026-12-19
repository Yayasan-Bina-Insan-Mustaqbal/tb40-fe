/// <reference types="vitest/jsdom" />
// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getShareResult, getSubmission } from './api-client'
import { resolveOrg } from './orgs'
import { loadReport } from './report'
import { browserSession, clearActiveSubmission, rememberSubmission, resumeCandidate, saveSessionOrg } from './submission-session'

vi.mock('./api-client', () => ({
  getShareResult: vi.fn(),
  getSubmission: vi.fn(),
}))

const slug = 'rumah-belajar-al-fitrah'
const activeKey = 'tb40_active_submission_id'

beforeEach(() => {
  vi.stubGlobal('localStorage', jsdom.window.localStorage)
  localStorage.clear()
  vi.resetAllMocks()
  localStorage.setItem(activeKey, 'mine')
})

describe('Kepemilikan sesi', () => {
  it('memigrasikan sesi lama sekali dan menolak /test?id=other tanpa mengganti sesi', () => {
    expect(browserSession('other')).toMatchObject({ activeId: 'mine', ownedId: null })
    expect(localStorage.getItem(activeKey)).toBe('mine')
    expect(browserSession().ownedId).toBe('mine')
    localStorage.setItem(activeKey, 'other')
    expect(browserSession().ownedId).toBeNull()
    expect(browserSession('other').ownedId).toBeNull()
  })

  it('mengutamakan sesi aktif dan hanya memeriksa ID terakhir milik peramban bila penanda aktif hilang', () => {
    rememberSubmission('new', slug)
    rememberSubmission('mine')
    expect(resumeCandidate()).toBe('mine')
    clearActiveSubmission('mine')
    expect(resumeCandidate()).toBe('new')
    expect(browserSession().activeId).toBeNull()
    localStorage.setItem(activeKey, 'other')
    expect(resumeCandidate()).toBe('new')
  })

  it('mempertahankan kepemilikan setelah selesai tanpa menghapus sesi baru', () => {
    rememberSubmission('new', slug)
    clearActiveSubmission('mine')
    expect(browserSession().activeId).toBe('new')
    clearActiveSubmission('new')
    expect(browserSession('new')).toEqual({ activeId: null, ownedId: 'new', org: slug })
    expect(browserSession('mine').org).toBeUndefined()
  })

  it('memuat identitas pemilik dari sesi tanpa meminta versi publik', async () => {
    const data = { id: 'mine', subject_name: 'Fulan Ujicoba', age: 30, result: { julukan: 'Uji' } }
    vi.mocked(getSubmission).mockResolvedValue(data)
    expect((await loadReport({ id: 'mine' })).data).toEqual(data)
    expect(getShareResult).not.toHaveBeenCalled()
  })

  it('menampilkan laporan orang lain tanpa mengambil ulang data atau mengganti sesi', async () => {
    rememberSubmission('mine', slug)
    const shared = { result: { julukan: 'Peserta lain' }, status: 'complete' }
    vi.mocked(getShareResult).mockResolvedValue(shared)
    const report = await loadReport({ id: 'other' })
    expect(getShareResult).toHaveBeenCalledWith('other')
    expect(getSubmission).not.toHaveBeenCalled()
    expect(report).toEqual({ id: 'other', data: shared, resumeId: 'mine', ownedId: null, org: undefined })
    expect(browserSession()).toEqual({ activeId: 'mine', ownedId: 'mine', org: slug })
  })

  it('hanya mencoba ID yang diminta jika hasil bagikan kosong', async () => {
    vi.mocked(getShareResult).mockResolvedValue({})
    vi.mocked(getSubmission).mockResolvedValue({ status: 404 })
    expect((await loadReport({ id: 'missing' })).data).toBeNull()
    expect(getSubmission).toHaveBeenCalledExactlyOnceWith('missing')
    expect(browserSession().activeId).toBe('mine')
  })

  it('mengambil laporan dengan ID yang sama jika hasil bagikan berupa objek kosong', async () => {
    const data = { id: 'other', result: { julukan: 'Peserta lain' } }
    vi.mocked(getShareResult).mockResolvedValue({ result: {} })
    vi.mocked(getSubmission).mockResolvedValue(data)
    expect(await loadReport({ id: 'other' })).toMatchObject({ data, resumeId: 'mine', ownedId: null })
    expect(getSubmission).toHaveBeenCalledExactlyOnceWith('other')
  })

  it.each(['id', 't1', 't2', 't3', 't4'])('menolak sesi lokal bila parameter %s kosong', async (key) => {
    const report = await loadReport({ [key]: '' })
    expect(report.data).toBeNull()
    expect(getShareResult).not.toHaveBeenCalled()
    expect(getSubmission).not.toHaveBeenCalled()
  })

  it('memakai sesi lokal hanya untuk laporan tanpa ID dan skor', async () => {
    const data = { id: 'mine', halfway_report: { completion_percentage: 50 } }
    vi.mocked(getSubmission).mockResolvedValue(data)
    expect((await loadReport({ t3: 'scores' })).ownedId).toBeNull()
    expect(await loadReport({})).toMatchObject({ data, ownedId: 'mine', resumeId: null })
    expect(getSubmission).toHaveBeenCalledExactlyOnceWith('mine')
  })
})

it('mengutamakan nama dari API, lalu ID, URL, dan lembaga sesi yang dikenal', () => {
  const other = 'yayasan-bina-insan-mustaqbal'
  expect(resolveOrg({ org_name: 'Nama API', org_id: other }, slug).name).toBe('Nama API')
  expect(resolveOrg({ org_id: other }, slug).name).toBe('Yayasan Bina Insan Mustaqbal')
  expect(resolveOrg(null, slug).name).toBe('Rumah Belajar Al Fithrah')
  expect(resolveOrg(null, 'unknown', slug).slug).toBe(slug)
  expect(resolveOrg(null, 'unknown').name).toBeUndefined()
})

it('memilih lembaga awal dari tautan atau sesi, lalu menyimpan perubahan per ID', () => {
  const other = 'yayasan-bina-insan-mustaqbal'
  rememberSubmission('mine', slug)
  rememberSubmission('another', other)
  expect(resolveOrg({}, undefined, browserSession('mine').org).slug).toBe(slug)
  expect(resolveOrg({}, other, browserSession('mine').org).slug).toBe(other)
  saveSessionOrg('mine', other)
  expect(browserSession('mine').org).toBe(other)
  saveSessionOrg('mine', 'unknown')
  expect(browserSession('mine').org).toBe(other)
  saveSessionOrg('mine', null)
  expect(browserSession('mine').org).toBeUndefined()
  expect(browserSession('another')).toMatchObject({ activeId: 'another', org: other })
})
