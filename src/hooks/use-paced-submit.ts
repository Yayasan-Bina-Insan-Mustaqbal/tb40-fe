import { useMemo } from 'react'
import { useAsyncDebouncer } from '@tanstack/react-pacer'
import { evaluateStep, getSubmission } from '@/lib/api-client'
import type { EvaluatePayload } from '@/lib/api-client'

type Sequence = { current: number }
type SaveResult = Awaited<ReturnType<typeof evaluateStep>>

// Allocate sequence numbers when sending, after earlier writes have settled.
function createWriter(id: string | null, sequence: Sequence) {
  let tail = Promise.resolve()

  async function write(payload: EvaluatePayload): Promise<SaveResult> {
    if (!id) throw new Error('ID sesi tidak tersedia')
    const send = () => evaluateStep(id, { ...payload, sequence_number: sequence.current + 1 })
    let result = await send()
    if (result.status === 409) {
      const current = result.current_sequence ?? (await getSubmission(id)).sequence_number
      if (!Number.isSafeInteger(current)) return result
      sequence.current = current
      result = await send()
    }
    if (result.saved) sequence.current = result.sequence_number ?? sequence.current + 1
    else if (Number.isSafeInteger(result.current_sequence)) sequence.current = result.current_sequence
    return result
  }

  return (payload: EvaluatePayload) => {
    const request = tail.then(() => write(payload))
    // Return failures to the caller while allowing the next queued write to run.
    tail = request.then(() => undefined, () => undefined)
    return request
  }
}

interface Options {
  submissionId: string | null
  sequenceNumberRef: Sequence
  onSaved: (result: SaveResult) => void
  onError: (result: SaveResult) => void
  debounceMs?: number
}

export function useDebouncedEvaluate({
  submissionId, sequenceNumberRef, onSaved, onError, debounceMs = 1000,
}: Options) {
  const write = useMemo(() => createWriter(submissionId, sequenceNumberRef), [submissionId, sequenceNumberRef])
  const debouncer = useAsyncDebouncer(
    async (payload: EvaluatePayload) => {
      const result = await write(payload)
      if (result.saved) onSaved(result)
      else onError(result)
    },
    { wait: debounceMs, leading: false, trailing: true, onError: () => onError({}) },
    (state) => ({ isExecuting: state.isExecuting, isPending: state.isPending }),
  )

  return {
    trigger: (payload: EvaluatePayload) => debouncer.maybeExecute(payload),
    submit: (payload: EvaluatePayload) => {
      debouncer.cancel()
      return write(payload)
    },
    isSaving: debouncer.state.isExecuting,
    isPending: debouncer.state.isPending || debouncer.state.isExecuting,
  }
}
