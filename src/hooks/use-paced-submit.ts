import { useCallback, useRef } from "react"
import { useAsyncDebouncer } from "@tanstack/react-pacer"
import type { EvaluatePayload } from "@/lib/api-client"

interface UseDebouncedEvaluateOptions {
  submissionId: string | null
  sequenceNumberRef: React.MutableRefObject<number>
  onSaved: (res: any) => void
  onConflict: (res: any) => void
  onError: (err: unknown) => void
  debounceMs?: number
}

export function useDebouncedEvaluate({
  submissionId,
  sequenceNumberRef,
  onSaved,
  onConflict,
  onError,
  debounceMs = 1000,
}: UseDebouncedEvaluateOptions) {
  const lastPayloadRef = useRef<EvaluatePayload | null>(null)

  const debouncer = useAsyncDebouncer(
    async (payload: EvaluatePayload) => {
      if (!submissionId) return
      const { evaluateStep } = await import("@/lib/api-client")
      const res = await evaluateStep(submissionId, payload)
      if (res.saved) {
        sequenceNumberRef.current = res.sequence_number || payload.sequence_number!
        onSaved(res)
      } else if (res.status === 409) {
        onConflict(res)
      }
      return res
    },
    {
      wait: debounceMs,
      leading: false,
      trailing: true,
      onError: (err: unknown) => onError(err),
    },
    (state) => ({
      isExecuting: state.isExecuting,
      isPending: state.isPending,
      status: state.status,
    }),
  )

  const trigger = useCallback(
    (payload: EvaluatePayload) => {
      lastPayloadRef.current = payload
      debouncer.maybeExecute(payload)
    },
    [debouncer],
  )

  const flush = useCallback(() => {
    debouncer.flush()
  }, [debouncer])

  const cancel = useCallback(() => {
    debouncer.cancel()
    lastPayloadRef.current = null
  }, [debouncer])

  return {
    trigger,
    flush,
    cancel,
    isSaving: debouncer.state.isExecuting,
    isPending: debouncer.state.isPending,
  }
}
