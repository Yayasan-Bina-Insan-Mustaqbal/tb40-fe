import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { ArrowRight, Loader2 } from 'lucide-react'
import { evaluateStep } from '@/lib/api-client'
import { useWizardContext } from '@/lib/wizard-context'

export const Route = createFileRoute('/test/step-1')({
  component: Step1Tier1,
})

function Step1Tier1() {
  const navigate = useNavigate()
  const {
    submissionId, submission, setSubmission,
    submitting, setSubmitting, setIsOffline,
    setLastSavedTimestamp, sequenceNumberRef,
  } = useWizardContext()

  const [introvertVal, setIntrovertVal] = useState<number>(
    submission?.answers?.tier_1?.introvert ?? 50
  )
  const [extrovertVal, setExtrovertVal] = useState<number>(
    submission?.answers?.tier_1?.extrovert ?? 50
  )

  const handleIntrovertChange = (val: number) => {
    setIntrovertVal(val)
    setExtrovertVal(100 - val)
  }

  const handleSubmit = async () => {
    if (!submissionId) return
    setSubmitting(true)
    try {
      const nextSeq = sequenceNumberRef.current + 1
      const res = await evaluateStep(submissionId, {
        sequence_number: nextSeq,
        answers: { tier_1: { introvert: introvertVal, extrovert: extrovertVal } },
      })
      if (res.saved) {
        sequenceNumberRef.current = res.sequence_number || nextSeq
        setLastSavedTimestamp(new Date().toLocaleTimeString())
        setSubmission((prev: any) => ({ ...prev, ...res }))
        navigate({ to: '/test/step-2', search: { id: submissionId } })
      } else if (res.status === 409) {
        sequenceNumberRef.current = res.current_sequence || sequenceNumberRef.current
      }
    } catch (err) {
      console.error('Tier 1 save error:', err)
      setIsOffline(true)
    } finally {
      setSubmitting(false)
    }
  }

  const isChild = submission?.type === 'tb40anak'

  return (
    <div className="w-full bg-card/90 border border-border rounded-2xl p-6 sm:p-8 shadow-xl">
      <div className="mb-6">
        <span className="text-xs font-bold text-primary uppercase tracking-wider">Tier 1: Energi Sosial</span>
        <h2 className="text-2xl font-bold text-foreground mt-1">
          {isChild ? 'Gaya Mengisi Energi Diri (Menyendiri vs Ramai-Ramai)' : 'Alokasi Energi Sosial (Introvert vs Extrovert)'}
        </h2>
        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
          {isChild ? 'Mana yang lebih membuatmu bersemangat & ceria? Geser slider untuk membagi kebiasaanmu!' : 'Tentukan pembagian persen kecenderungan energi sosial Anda. Total alokasi harus berjumlah 100%.'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="p-4 rounded-xl bg-muted/60 border border-border text-center">
          <span className="text-xs text-muted-foreground block mb-1">
            {isChild ? 'Suka Menyendiri 🌿' : 'Introvert (Menyendiri/Internal)'}
          </span>
          <span className="text-3xl font-extrabold text-primary">{introvertVal}%</span>
        </div>
        <div className="p-4 rounded-xl bg-muted/60 border border-border text-center">
          <span className="text-xs text-muted-foreground block mb-1">
            {isChild ? 'Suka Ramai-Ramai 🎉' : 'Extrovert (Berinteraksi/Eksternal)'}
          </span>
          <span className="text-3xl font-extrabold text-accent">{extrovertVal}%</span>
        </div>
      </div>

      <div className="space-y-4 mb-8">
        <div className="flex justify-between text-xs text-muted-foreground font-semibold">
          <span>{isChild ? 'Fokus Sendiri' : '100% Introvert'}</span>
          <span>50% / 50%</span>
          <span>{isChild ? 'Main Bersama' : '100% Extrovert'}</span>
        </div>
        <Slider value={[introvertVal]} onValueChange={(val) => handleIntrovertChange(val[0])} min={0} max={100} step={5} className="py-4" />
      </div>

      <Button onClick={handleSubmit} disabled={submitting}
        className="w-full bg-primary hover:bg-primary text-primary-foreground font-bold py-6 text-base shadow-lg shadow-primary/20">
        {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Simpan & Lanjutkan <ArrowRight className="w-5 h-5 ml-2" /></>}
      </Button>
    </div>
  )
}
