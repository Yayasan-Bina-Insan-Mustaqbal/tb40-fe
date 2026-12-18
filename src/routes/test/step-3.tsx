import { useRef, useState, useCallback } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Loader2 } from 'lucide-react'
import { clearActiveSubmission } from '@/lib/submission-session'
import { evaluateStep } from '@/lib/api-client'
import { resolveQuestionPart } from '@/lib/tier3-questions'
import { useWizardContext } from '@/lib/wizard-context'
import { useDebouncedEvaluate } from '@/hooks/use-paced-submit'

export const Route = createFileRoute('/test/step-3')({
  component: Step3Sliders,
})

function Step3Sliders() {
  const navigate = useNavigate()
  const {
    submissionId, submission, setSubmission, schema, setSchema,
    submitting, setSubmitting, setIsOffline,
    setLastSavedTimestamp, sequenceNumberRef,
    currentTier, isComplete, setProfileModalOpen,
  } = useWizardContext()

  const isT4 = currentTier === 'tier_4'
  const accumulatedRef = useRef<Record<string, number>>(
    (() => {
      const existing = isT4 ? submission?.answers?.tier_4 : submission?.answers?.tier_3
      return existing ? { ...existing } : {}
    })()
  )
  const [, setTick] = useState(0)
  const forceUpdate = useCallback(() => setTick((n: number) => n + 1), [])

  const debouncedAutoSave = useDebouncedEvaluate({
    submissionId,
    sequenceNumberRef,
    debounceMs: 1000,
    onSaved: (res) => {
      setLastSavedTimestamp(new Date().toLocaleTimeString())
      if (!isT4) setSubmission((prev) => ({ ...prev, ...res }))
    },
    onConflict: (res) => {
      sequenceNumberRef.current = res.current_sequence || sequenceNumberRef.current
    },
    onError: () => setIsOffline(true),
  })

  const getSliderEmoji = (val: number) => {
    if (schema?.range_labels && schema.range_labels.length > 0) {
      const band = schema.range_labels.find((r: any) => val >= r.min && val <= r.max)
      if (band?.emoji) return band.emoji
    }
    if (val <= 20) return '🤫'
    if (val <= 40) return '🌿'
    if (val <= 60) return '🤝'
    if (val <= 80) return '🎉'
    return '🧠'
  }

  const getSliderLabel = (val: number) => {
    if (schema?.range_labels && schema.range_labels.length > 0) {
      const band = schema.range_labels.find((r: any) => val >= r.min && val <= r.max)
      if (band?.label) return band.label
    }
    if (val <= 20) return 'Sangat Tidak Sesuai'
    if (val <= 40) return 'Kurang Sesuai'
    if (val <= 60) return 'Cukup Sesuai'
    if (val <= 80) return 'Sangat Sesuai'
    return 'Sangat Dominan'
  }

  const handleSliderChange = (qId: string, val: number) => {
    accumulatedRef.current[qId] = val
    forceUpdate()

    if (submissionId) {
      const nextSeq = sequenceNumberRef.current + 1
      debouncedAutoSave.trigger({
        sequence_number: nextSeq,
        answers: isT4 ? { tier_4: accumulatedRef.current } : { tier_3: accumulatedRef.current },
        ...(isT4 ? { request_precision: true } : {}),
      })
    }
  }

  const handleSubmit = async () => {
    if (!submissionId || submitting || debouncedAutoSave.isSaving) return
    debouncedAutoSave.cancel()
    setSubmitting(true)
    try {
      const nextSeq = sequenceNumberRef.current + 1
      const currentQuestions = schema?.questions || []
      currentQuestions.forEach((q: any) => {
        if (!(q.id in accumulatedRef.current)) {
          accumulatedRef.current[q.id] = q.default_value ?? 50
        }
      })

      const payload: any = {
        sequence_number: nextSeq,
        answers: isT4 ? { tier_4: accumulatedRef.current } : { tier_3: accumulatedRef.current },
      }
      if (isT4) payload.request_precision = true

      const res = await evaluateStep(submissionId, payload)
      if (!res.saved) {
        if (res.current_sequence) sequenceNumberRef.current = res.current_sequence
        alert('Jawaban belum tersimpan. Silakan coba lagi.')
        return
      }
      if (res.sequence_number) sequenceNumberRef.current = res.sequence_number
      const part = await resolveQuestionPart(res, accumulatedRef.current, submission)
      setSubmission((prev) => ({ ...prev, ...part }))

      if (part.status === 'incomplete' && part.next_tier !== 'profile_required') {
        setSchema(part)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else if (res.status === 'complete') {
        clearActiveSubmission(submissionId)
        navigate({ to: '/result', search: { id: submissionId } })
      }
    } catch (err) {
      console.error('Step 3 error:', err)
      setIsOffline(true)
    } finally {
      setSubmitting(false)
    }
  }

  if (currentTier === 'profile_required') {
    return (
      <div className="space-y-4 text-center">
        <p>Lengkapi profil untuk melanjutkan ke Tier 3.</p>
        <Button onClick={() => setProfileModalOpen(true)}>Lanjutkan</Button>
      </div>
    )
  }

  const questions = schema?.questions
  if (!questions?.length) {
    return (
      <div className="space-y-4 text-center">
        <p role="alert">Pertanyaan belum tersedia. Silakan muat ulang halaman.</p>
        <Button onClick={() => window.location.reload()}>Muat ulang</Button>
      </div>
    )
  }

  const currentPart = submission?.current_part || 1
  const totalParts = submission?.total_parts || (isT4 ? 18 : 6)
  const isLastPart = currentPart >= totalParts || isComplete

  return (
    <div className="w-full space-y-6">
      <div className="bg-card/90 border border-border rounded-2xl p-6 sm:p-8 shadow-xl">
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-primary uppercase tracking-wider">
              {schema?.part_title || (isT4 ? 'Evaluasi Presisi Bakat' : 'Pendalaman Indikator Bakat')}
            </span>
            <span className="text-xs text-muted-foreground font-semibold shrink-0">
              {isT4 ? `Putaran ${currentPart}/${totalParts}` : `Progres (${currentPart}/${totalParts})`}
            </span>
          </div>
          <h2 className="text-2xl font-bold text-foreground mt-1">
            {schema?.part_title || (isT4 ? 'Evaluasi Presisi Bakat' : 'Pendalaman Indikator Bakat')}
          </h2>
          {isT4 && (
            <p className="text-sm font-semibold mt-2" role="status">
              {submission?.completed_pillars_count ?? 0} dari {submission?.total_pillars_count ?? 40} pilar sudah dijawab
            </p>
          )}
          <p className="text-sm text-muted-foreground mt-2">
            Geser slider sesuai tingkat kesesuaian setiap pernyataan dengan kondisi diri Anda.
          </p>
        </div>

        <div className="space-y-8">
          {questions.map((q: any, idx: number) => {
            const currentVal: number = accumulatedRef.current[q.id] ?? q.default_value ?? 50
            return (
              <div key={q.id || idx} className="p-4 rounded-xl bg-muted/40 border border-border space-y-3">
                <div className="flex justify-between items-start gap-4">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">#{idx + 1}</span>
                  <div className="text-right">
                    <span className="text-lg mr-1">{getSliderEmoji(currentVal)}</span>
                    <span className="text-xs font-semibold text-muted-foreground">{getSliderLabel(currentVal)} ({currentVal}%)</span>
                  </div>
                </div>
                <p className="text-sm font-medium text-foreground leading-relaxed">{q.text}</p>
                <Slider disabled={submitting} value={[currentVal]} onValueChange={(val) => handleSliderChange(q.id, val[0])} min={0} max={100} step={5} className="py-2" />
              </div>
            )
          })}
        </div>

        <div className="mt-8 space-y-3">
          {debouncedAutoSave.isSaving && (
            <p className="text-xs text-amber-400 text-center">Menyimpan otomatis...</p>
          )}
          <Button onClick={handleSubmit} disabled={submitting || debouncedAutoSave.isSaving}
            className="w-full bg-primary hover:bg-primary text-primary-foreground font-bold py-6 text-base shadow-lg shadow-primary/20">
            {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : (
              isLastPart
                ? <>{isT4 ? 'Lihat Laporan Presisi Full (100%) ➔' : 'Lihat Laporan Analisis Lengkap (100%) ➔'}</>
                : <>{isT4 ? 'Lanjutkan Presisi ➔' : 'Lanjutkan ➔'}</>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
