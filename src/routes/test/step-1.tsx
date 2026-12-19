import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isRanking, storeRanking } from '@/lib/social-energy'
import type { Ego } from '@/lib/social-energy'
import { useWizardContext } from '@/lib/wizard-context'

export const Route = createFileRoute('/test/step-1')({
  component: EgoRanking,
})

function EgoRanking() {
  const navigate = useNavigate()
  const { submissionId, submission, ranking, setRanking } = useWizardContext()
  const [order, setOrder] = useState<Ego[]>(ranking ?? [])
  const isChild = submission?.type === 'tb40anak'

  function proceed() {
    if (!submissionId || !isRanking(order)) return
    storeRanking(submissionId, order)
    setRanking(order)
    void navigate({ to: '/test/step-2', search: { id: submissionId } })
  }

  const options: { key: Ego; label: string; desc: string }[] = [
    {
      key: 'karsa',
      label: isChild ? 'Suka Bergerak & Bekerja Nyata ⚡' : 'Fisik · Karsa (Aksi, Eksekusi & Pekerja Keras ⚡)',
      desc: isChild ? 'Senang langsung mencoba, menyelesaikan tugas, dan aktif bergerak.' : 'Sektor penggerak utama, berfokus pada aksi cepat, hasil nyata, dan penyelesaian tugas.',
    },
    {
      key: 'cipta',
      label: isChild ? 'Suka Berpikir & Menemukan Ide 💡' : 'Akal · Cipta (Gagasan, Analisis & Logika 💡)',
      desc: isChild ? 'Senang penasaran, membaca, menggambar ide, dan memecahkan teka-teki.' : 'Suka berpikir mendalam, menganalisis data, dan menciptakan ide.',
    },
    {
      key: 'rasa',
      label: isChild ? 'Suka Berteman & Membantu Teman ❤️' : 'Hati · Rasa (Perasaan, Empati & Pelayanan ❤️)',
      desc: isChild ? 'Senang berbagi, mendengarkan cerita teman, dan peduli dengan sesama.' : 'Sensitif terhadap perasaan orang lain, senang membantu, dan membina hubungan.',
    },
  ]

  return (
    <div className="w-full bg-card/90 border border-border rounded-2xl p-6 sm:p-8 shadow-xl">
      <h2 className="text-2xl font-bold">
        {isChild ? 'Urutan Kebiasaan & Bakat Kesukaanmu' : 'Urutkan Fisik, Akal, dan Hati'}
      </h2>
      <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
        {isChild ? 'Pilih ketiganya, mulai dari yang paling kamu suka. Ketuk lagi untuk membatalkan.'
          : 'Pilih ketiga unsur mulai dari yang paling menggambarkan diri Anda. Pilih kembali untuk membatalkan.'}
      </p>
      <div className="space-y-3 my-6">
        {options.map(({ key, label, desc }) => {
          const rank = order.indexOf(key) + 1
          return (
            <button type="button" key={key} aria-pressed={rank > 0}
              onClick={() => setOrder(rank ? order.filter(item => item !== key) : [...order, key])}
              className={`w-full p-4 rounded-xl border cursor-pointer flex items-start gap-4 text-left focus-visible:ring-2 focus-visible:ring-ring ${
                rank ? 'bg-primary/10 border-primary/60 shadow-md' : 'bg-muted/40 border-border hover:border-primary'
              }`}>
              <span className={`size-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                rank ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}>
                {rank ? `#${rank}` : '+'}
              </span>
              <span>
                <span className="block font-semibold text-sm">{label}</span>
                <span className="block text-xs text-muted-foreground mt-1">{desc}</span>
              </span>
            </button>
          )
        })}
      </div>
      <Button onClick={proceed} disabled={!isRanking(order)} className="w-full font-bold py-6 text-base">
        Lanjut ke Energi Sosial <ArrowRight />
      </Button>
    </div>
  )
}
