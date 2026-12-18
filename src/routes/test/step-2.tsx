import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { ArrowRight, Loader2, BookOpen, Heart, Sparkles } from 'lucide-react'
import { evaluateStep } from '@/lib/api-client'
import { useWizardContext } from '@/lib/wizard-context'

export const Route = createFileRoute('/test/step-2')({
  component: Step2Tier2,
})

function Step2Tier2() {
  const navigate = useNavigate()
  const {
    submissionId, submission, setSubmission,
    submitting, setSubmitting, setIsOffline,
    setLastSavedTimestamp, sequenceNumberRef, setProfileModalOpen,
  } = useWizardContext()

  const [forcedRanking, setForcedRanking] = useState<string[]>(
    (() => {
      const t2 = submission?.answers?.tier_2
      if (!t2) return []
      return Array.isArray(t2) ? t2 : (t2.order || [])
    })()
  )

  const toggleRankingItem = (itemKey: string) => {
    if (forcedRanking.includes(itemKey)) {
      setForcedRanking(forcedRanking.filter((k) => k !== itemKey))
    } else if (forcedRanking.length < 3) {
      setForcedRanking([...forcedRanking, itemKey])
    }
  }

  const handleSubmit = async () => {
    if (!submissionId || forcedRanking.length !== 3) return
    setSubmitting(true)
    try {
      const nextSeq = sequenceNumberRef.current + 1
      const res = await evaluateStep(submissionId, {
        sequence_number: nextSeq,
        answers: { tier_2: forcedRanking },
      })
      if (res.saved) {
        sequenceNumberRef.current = res.sequence_number || nextSeq
        setLastSavedTimestamp(new Date().toLocaleTimeString())
        setSubmission((prev: any) => ({ ...prev, ...res }))
        navigate({ to: '/test/step-3', search: { id: submissionId } })
      } else if (res.status === 409) {
        sequenceNumberRef.current = res.current_sequence || sequenceNumberRef.current
      }
    } catch (err) {
      console.error('Tier 2 save error:', err)
      setIsOffline(true)
    } finally {
      setSubmitting(false)
    }
  }

  const isChild = submission?.type === 'tb40anak'
  const isProfileRequired = submission?.next_tier === 'profile_required'

  const orientationOptions = [
    {
      key: 'karsa',
      label: isChild ? 'Suka Bergerak & Bekerja Nyata ⚡' : 'Karsa (Aksi, Eksekusi & Pekerja Keras ⚡)',
      desc: isChild ? 'Senang langsung mencoba, menyelesaikan tugas, dan aktif bergerak.' : 'Sektor penggerak utama, berfokus pada aksi cepat, hasil nyata, dan penyelesaian tugas.',
    },
    {
      key: 'cipta',
      label: isChild ? 'Suka Berpikir & Menemukan Ide 💡' : 'Cipta (Gagasan, Analisis & Logika 💡)',
      desc: isChild ? 'Senang penasaran, membaca, menggambar ide, dan memecahkan teka-teki.' : 'Suka berpikir mendalam, menganalisis data, dan menciptakan ide.',
    },
    {
      key: 'rasa',
      label: isChild ? 'Suka Berteman & Membantu Teman ❤️' : 'Rasa (Perasaan, Empati & Pelayanan ❤️)',
      desc: isChild ? 'Senang berbagi, mendengarkan cerita teman, dan peduli dengan sesama.' : 'Sensitif terhadap perasaan orang lain, senang membantu, dan membina hubungan.',
    },
  ]

  return (
    <div className="w-full space-y-6">

      {/* Halfway Teaser Report (if profile required) */}
      {isProfileRequired && submission.halfway_report?.preliminary_results && (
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
                {submission.halfway_report.preliminary_results.ranked_categories.map((cat: any, i: number) => (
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

      {/* Tier 2 Forced Ranking Form */}
      <div className="bg-card/90 border border-border rounded-2xl p-6 sm:p-8 shadow-xl">
        <div className="mb-6">
          <span className="text-xs font-bold text-primary uppercase tracking-wider">Orientasi Bakat Utama</span>
          <h2 className="text-2xl font-bold text-foreground mt-1">
            {isChild ? 'Urutan Kebiasaan & Bakat Kesukaanmu' : 'Pemeringkatan Orientasi Bakat Utama'}
          </h2>
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
            Pilih urutan 1, 2, dan 3 dari kelompok aktivitas di bawah ini yang paling menggambarkan diri Anda.
          </p>
        </div>

        <div className="space-y-3 mb-8">
          {orientationOptions.map((item) => {
            const rankIndex = forcedRanking.indexOf(item.key)
            const isSelected = rankIndex !== -1
            return (
              <div key={item.key} onClick={() => toggleRankingItem(item.key)}
                className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-4 ${
                  isSelected ? 'bg-primary/10 border-primary/60 text-foreground shadow-md' : 'bg-muted/40 border-border hover:border-border text-muted-foreground'
                }`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                  isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                }`}>
                  {isSelected ? `#${rankIndex + 1}` : '+'}
                </div>
                <div>
                  <h4 className="font-semibold text-sm text-foreground">{item.label}</h4>
                  <p className="text-xs text-muted-foreground mt-1">{item.desc}</p>
                </div>
              </div>
            )
          })}
        </div>

        {/* CTA for profile completion if needed */}
        {isProfileRequired && (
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
        )}

        <Button onClick={handleSubmit} disabled={submitting || forcedRanking.length !== 3}
          className="w-full bg-primary hover:bg-primary text-primary-foreground font-bold py-6 text-base shadow-lg shadow-primary/20">
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Simpan & Lihat Hasil Awal <ArrowRight className="w-5 h-5 ml-2" /></>}
        </Button>
      </div>
    </div>
  )
}
