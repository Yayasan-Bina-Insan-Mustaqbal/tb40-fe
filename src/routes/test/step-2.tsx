import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ArrowRight, Loader2, BookOpen, Heart, Sparkles } from 'lucide-react'
import { ButterflyChart } from '@/components/butterfly-chart'
import { Button } from '@/components/ui/button'
import { evaluateStep, submissionError } from '@/lib/api-client'
import { storeRanking } from '@/lib/social-energy'
import { useWizardContext } from '@/lib/wizard-context'

export const Route = createFileRoute('/test/step-2')({
  component: SocialEnergy,
})

function SocialEnergy() {
  const {
    submissionId, submission, setSubmission, ranking, currentTier, setSchema,
    submitting, setSubmitting, setLastSavedTimestamp, sequenceNumberRef,
  } = useWizardContext()
  const saved: unknown = submission?.answers?.tier_1?.introvert
  const [introvert, setIntrovert] = useState<number | null>(
    typeof saved === 'number' && saved >= 0 && saved <= 100 ? saved : null,
  )
  const [error, setError] = useState('')
  const isChild = submission?.type === 'tb40anak'

  async function handleSubmit() {
    if (!submissionId || !ranking || introvert === null || submitting) return
    setSubmitting(true)
    setError('')
    try {
      // v0.3 merges answers before evaluation. Leave a resumed tier_1 intact
      // unless the participant explicitly changed their allocation.
      const answers = {
        ...(introvert === saved ? {} : { tier_1: { introvert, extrovert: 100 - introvert } }),
        tier_2: ranking,
      }
      const nextSeq = sequenceNumberRef.current + 1
      const res = await evaluateStep(submissionId, { sequence_number: nextSeq, answers })
      if (!res.saved || !res.next_tier) {
        setError(res.status === 409 ? 'Sesi berubah di tab lain. Muat ulang sebelum melanjutkan.' : submissionError(res))
        return
      }
      sequenceNumberRef.current = res.sequence_number ?? nextSeq
      setLastSavedTimestamp(new Date().toLocaleTimeString())
      setSchema(res)
      setSubmission(prev => ({ ...prev, ...res, answers: { ...prev?.answers, ...answers } }))
      storeRanking(submissionId, null)
    } finally {
      setSubmitting(false)
    }
  }

  if (currentTier === 'profile_required') return <ProfilePreview />
  if (!ranking) return null

  const valueText = introvert === null ? 'Geser untuk memilih'
    : isChild ? `Sendiri ${introvert}%, bersama teman ${100 - introvert}%`
    : `Introvert ${introvert}%, Ekstrovert ${100 - introvert}%`

  return (
    <div className="w-full bg-card/90 border border-border rounded-2xl p-4 sm:p-8 shadow-xl space-y-5">
      <div>
        <h2 className="text-2xl font-bold">
          {isChild ? 'Gaya Mengisi Energi Diri (Menyendiri vs Ramai-Ramai)' : 'Energi Sosial'}
        </h2>
        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
          {isChild ? 'Mana yang lebih membuatmu bersemangat & ceria? Geser slider untuk membagi kebiasaanmu!'
            : 'Geser ke arah yang paling sesuai dengan cara Anda mengisi energi.'}
        </p>
      </div>
      <ButterflyChart order={ranking} introvert={introvert} />
      <div>
        <div className="grid grid-cols-2 gap-4 text-sm font-semibold" id="energy-ends">
          <span>{isChild ? 'Suka Menyendiri 🌿' : 'Introvert · isi energi saat sendiri'}</span>
          <span className="text-right">{isChild ? 'Suka Ramai-Ramai 🎉' : 'Ekstrovert · isi energi saat bersama orang'}</span>
        </div>
        <div className="relative flex items-center">
          <input type="range" min={0} max={100} step={5} value={100 - (introvert ?? 50)}
            onChange={event => setIntrovert(100 - event.currentTarget.valueAsNumber)}
            aria-label={isChild ? 'Gaya mengisi energi diri' : 'Energi sosial'}
            aria-describedby="energy-ends" aria-valuetext={valueText} disabled={submitting}
            className={`w-full h-12 cursor-pointer accent-primary focus-visible:outline-ring ${introvert === null ? 'opacity-50 focus-visible:opacity-100' : ''}`} />
          {introvert === null && (
            <span aria-hidden="true" className="absolute inset-0 flex justify-center items-center gap-7 text-3xl text-primary pointer-events-none motion-safe:animate-pulse">
              <span>‹</span><span>›</span>
            </span>
          )}
        </div>
        <p className="text-sm text-center font-semibold">{valueText}</p>
      </div>
      <Button variant="outline" className="w-full" onClick={() => setIntrovert(50)} disabled={submitting}>
        Pilih seimbang (50%)
      </Button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button onClick={handleSubmit} disabled={submitting || introvert === null}
        className="w-full font-bold py-6 text-base">
        {submitting ? <><Loader2 className="motion-safe:animate-spin" /> Menyimpan…</> : <>Simpan & Lanjutkan <ArrowRight /></>}
      </Button>
    </div>
  )
}

function ProfilePreview() {
  const { submission, setProfileModalOpen } = useWizardContext()
  return (
    <div className="w-full space-y-6">
      {/* Halfway Teaser Report (if profile required) */}
      {submission?.halfway_report?.preliminary_results && (
        <div className="bg-gradient-to-r from-primary/10 via-accent/10 to-card/10 border border-primary/40 rounded-2xl p-6 sm:p-8 backdrop-blur-md shadow-2xl space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-primary uppercase tracking-wider">Hasil Awal Sementara (50%)</span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/20 text-primary border border-primary/30">Laporan Orientasi Selesai</span>
          </div>
          <h3 className="text-2xl font-extrabold text-foreground">
            {submission.halfway_report.preliminary_results.panggilan || 'Sang Pelaksana Tangguh'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-card/70 border border-border">
              <BookOpen className="w-4 h-4 text-primary shrink-0" />
              <div>
                <span className="text-muted-foreground block text-[10px]">Gaya Belajar Utama</span>
                <strong className="text-foreground">{
                  typeof submission.halfway_report.preliminary_results.gaya_belajar === 'object'
                    ? (submission.halfway_report.preliminary_results.gaya_belajar?.gaya_belajar || submission.halfway_report.preliminary_results.gaya_belajar?.category_name || 'Kinestetik')
                    : (submission.halfway_report.preliminary_results.gaya_belajar || 'Kinestetik')
                }</strong>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-card/70 border border-border">
              <Heart className="w-4 h-4 text-accent shrink-0" />
              <div>
                <span className="text-muted-foreground block text-[10px]">Bahasa Hati Utama</span>
                <strong className="text-foreground">{
                  typeof submission.halfway_report.preliminary_results.bahasa_hati === 'object'
                    ? (submission.halfway_report.preliminary_results.bahasa_hati?.bahasa_hati || submission.halfway_report.preliminary_results.bahasa_hati?.category_name || 'Acts of Service')
                    : (submission.halfway_report.preliminary_results.bahasa_hati || 'Acts of Service')
                }</strong>
              </div>
            </div>
          </div>
          {submission.halfway_report?.preliminary_results?.ranked_categories && (
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Pemetaan 6 Kategori Bakat</h4>
              <div className="space-y-2">
                {submission.halfway_report.preliminary_results.ranked_categories.map((cat: { id?: string; name: string; score: number }, i: number) => (
                  <div key={cat.id || i} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-foreground">#{i + 1} {cat.name}</span>
                      <span className="text-primary">{cat.score}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-500" style={{ width: `${cat.score}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="p-6 rounded-2xl bg-gradient-to-r from-primary/20 via-accent/20 to-accent/20 border-2 border-primary/50 backdrop-blur-md text-center shadow-2xl space-y-3 mb-6">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-primary/20 border border-primary/30 text-primary flex items-center justify-center">
          <Sparkles className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-extrabold text-foreground">Ingin Analisis Pendalaman 18 Indikator?</h3>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          Lengkapi profil Anda untuk membuka pertanyaan pendalaman dan menghasilkan peta bakat presisi penuh.
        </p>
        <Button onClick={() => setProfileModalOpen(true)}>Lengkapi Profil</Button>
      </div>
    </div>
  )
}
