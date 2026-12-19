// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useDebouncedEvaluate } from './use-paced-submit'
import { submissionError } from '@/lib/api-client'

const payload = { answers: { tier_4: { p_10: 35 } }, request_precision: true }
const fetchMock = vi.fn<typeof fetch>()

function setup() {
  const sequenceNumberRef = { current: 19 }
  const options = { submissionId: 'mine', sequenceNumberRef, onSaved: vi.fn(), onError: vi.fn() }
  const { result } = renderHook(() => useDebouncedEvaluate(options))
  return { result, ...options }
}

function sequences() {
  return fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).sequence_number)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock.mockReset())
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('membatalkan autosave tertunda saat langsung melanjutkan', async () => {
  const { result } = setup()
  fetchMock.mockResolvedValueOnce(Response.json({ saved: true, sequence_number: 20 }))
  act(() => { void result.current.trigger(payload) })
  await act(async () => {
    await result.current.submit(payload)
    await vi.advanceTimersByTimeAsync(1500)
  })
  expect(sequences()).toEqual([20])
})

it('menunggu autosave yang berjalan dan mengirim nomor urut berikutnya', async () => {
  const { result, sequenceNumberRef } = setup()
  let finish!: (response: Response) => void
  fetchMock.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    .mockResolvedValueOnce(Response.json({ saved: true, sequence_number: 21 }))
  act(() => { void result.current.trigger(payload) })
  await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
  await act(async () => {
    const submit = result.current.submit(payload)
    await Promise.resolve()
    expect(sequences()).toEqual([20])
    finish(Response.json({ saved: true, sequence_number: 20 }))
    await submit
  })
  expect(sequences()).toEqual([20, 21])
  expect(sequenceNumberRef.current).toBe(21)
})

it.each([200, 409])('menyelaraskan urutan dan mengulang hanya sekali saat konflik HTTP %i', async status => {
  const { result, sequenceNumberRef } = setup()
  fetchMock.mockResolvedValueOnce(Response.json({ saved: false, status: 409, current_sequence: 23 }, { status }))
    .mockResolvedValueOnce(Response.json({ current_sequence: 25 }, { status: 409 }))
  const response = await result.current.submit(payload)
  expect(response.status).toBe(409)
  expect(sequences()).toEqual([20, 24])
  expect(sequenceNumberRef.current).toBe(25)
})

it('menyampaikan waktu tunggu kuota dan tidak mengulangi HTTP 429', async () => {
  const { result } = setup()
  fetchMock.mockResolvedValueOnce(new Response('Too many requests', { status: 429, headers: { 'Retry-After': '85' } }))
  expect(submissionError(await result.current.submit(payload))).toContain('2 menit')
  expect(sequences()).toEqual([20])
})
