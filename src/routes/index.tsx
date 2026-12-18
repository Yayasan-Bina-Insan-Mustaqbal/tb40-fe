import { useState, useEffect } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { findOrg } from '@/lib/orgs'
import { browserSession, clearActiveSubmission, rememberSubmission, resumeCandidate } from '@/lib/submission-session'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { createSubmission, getSubmission, submissionError } from '@/lib/api-client'
import {
  Sparkles,
  User,
  Users,
  ArrowRight,
  RotateCcw,
  ShieldCheck,
  Zap,
  Activity,
  Heart,
  Loader2,
} from 'lucide-react'
import { SessionSwitcher } from '@/components/session-switcher'
import { ModeToggle } from '@/components/mode-toggle'

export const Route = createFileRoute('/')({
  component: LandingPage,
  validateSearch: (search: Record<string, unknown>): { org?: string } => ({
    org: findOrg(search.org)?.slug,
  }),
})

function LandingPage() {
  const navigate = useNavigate()
  const { org } = Route.useSearch()
  const [loadingType, setLoadingType] = useState<'tb40' | 'tb40anak' | null>(null)
  const [activeSession, setActiveSession] = useState<{ id: string; type: string; current_tier: string } | null>(null)
  const [sessionError, setSessionError] = useState('')
  const [checkingSession, setCheckingSession] = useState(true)

  // Check for active unfinished session in localStorage
  useEffect(() => {
    async function checkActiveSession() {
      try {
        const savedId = resumeCandidate()
        if (savedId) {
          const res = await getSubmission(savedId)
          if (resumeCandidate() !== savedId) return
          const active = browserSession().activeId === savedId
          if (res.id === savedId && res.status === 'incomplete' && (active || res.next_tier === 'tier_4')) {
            if (!active) rememberSubmission(savedId)
            setActiveSession({
              id: res.id,
              type: res.type || 'tb40',
              current_tier: res.current_tier || 'tier_1',
            })
          } else if (res.status === 404) {
            clearActiveSubmission(savedId)
          } else if (!res.id) {
            setSessionError(`Sesi terakhir belum dapat dimuat. ${submissionError(res)}`)
          }
        }
      } catch (err) {
        console.warn('Session check failed:', err)
      } finally {
        setCheckingSession(false)
      }
    }
    checkActiveSession()
  }, [])

  const [confirmModalOpen, setConfirmModalOpen] = useState(false)
  const [pendingType, setPendingType] = useState<'tb40' | 'tb40anak' | null>(null)

  const handleStartTest = async (type: 'tb40' | 'tb40anak') => {
    if (activeSession) {
      setPendingType(type)
      setConfirmModalOpen(true)
      return
    }
    await executeNewSubmission(type)
  }

  const executeNewSubmission = async (type: 'tb40' | 'tb40anak') => {
    setSessionError('')
    setLoadingType(type)
    setConfirmModalOpen(false)
    try {
      const res = await createSubmission({ is_anonymous: true, type, org_id: org })
      if (typeof res?.id === 'string' && res.id) {
        try {
          rememberSubmission(res.id, org)
        } catch (error) {
          console.error('Gagal menyimpan sesi tes.', error)
          setSessionError('Sesi tidak dapat disimpan. Izinkan penyimpanan di peramban kamu lalu coba lagi.')
          return
        }
        window.location.href = `/test?id=${encodeURIComponent(res.id)}`
      } else {
        setSessionError(`Tes baru belum dapat dimulai. ${submissionError(res)}`)
      }
    } catch (err) {
      console.error('executeNewSubmission error:', err)
      setSessionError('Tidak dapat membuka sesi. Periksa koneksi internet lalu coba lagi.')
    } finally {
      setLoadingType(null)
    }
  }

  // Resume active session
  const handleResumeSession = () => {
    if (activeSession) {
      navigate({ to: '/test', search: { id: activeSession.id } })
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-primary selection:text-white">
      {/* Background Gradient Orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 -right-40 w-96 h-96 bg-accent/10 rounded-full blur-3xl" />
      </div>

      {/* Header Bar */}
      <header className="relative z-10 border-b border-border bg-card/50 backdrop-blur-md px-4 py-3 flex flex-wrap gap-2 items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight bg-gradient-to-r from-primary via-primary/60 to-white bg-clip-text text-transparent">
              Tafsir Bakat 40
            </h1>
            <p className="hidden sm:block text-xs text-muted-foreground">v0.3 Adaptive Assessment Engine</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-emerald-500/20">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            API v0.3 Ready
          </span>
          <SessionSwitcher org={org} disabled={loadingType !== null} />
          <ModeToggle />
        </div>
      </header>

      {/* Main Hero & CTA Section */}
      <main className="relative z-10 flex-1 container mx-auto px-4 py-12 max-w-4xl flex flex-col items-center justify-center text-center">
        
        {sessionError && (
          <div role="alert" className="w-full mb-6 rounded-xl border border-border bg-card p-4 text-card-foreground">
            <p>{sessionError}</p>
            <Button className="mt-3" onClick={() => window.location.reload()}>Muat ulang halaman</Button>
          </div>
        )}

        {/* Active Session Resume Banner */}
        {!checkingSession && activeSession && (
          <div className="w-full mb-8 p-4 rounded-2xl bg-gradient-to-r from-primary/10 via-accent/10 to-card/10 border border-primary/30 backdrop-blur-md flex flex-col gap-3 shadow-xl shadow-background/50 text-left">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-primary/20 text-primary">
                  <RotateCcw className="w-6 h-6 animate-spin-slow" />
                </div>
                <div>
                  <h3 className="font-semibold text-primary">Anda Memiliki Tes yang Belum Selesai</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    ID: <span className="font-mono text-primary">{activeSession.id}</span> ({activeSession.type === 'tb40anak' ? 'Versi Anak' : 'Versi Dewasa'})
                  </p>
                </div>
              </div>
              <Button
                onClick={handleResumeSession}
                className="bg-primary hover:bg-primary text-primary-foreground font-bold px-6 shadow-lg shadow-primary/20"
              >
                Lanjutkan Tes Saya
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground border-t border-border pt-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" />
              Tes sebelumnya tetap tersimpan dan bisa dibuka lagi lewat menu Sesi.
            </p>
          </div>
        )}

        {/* Hero Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-muted/80 border border-border text-muted-foreground text-xs font-medium mb-6">
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          Penilaian Bakat Bercabang Adaptif Tanpa Login Awal
        </div>

        {/* Main Title */}
        <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-4 leading-tight">
          Temukan Potensi Bakat Dominan <br />
          <span className="bg-gradient-to-r from-primary via-primary/80 to-accent bg-clip-text text-transparent">
            Secara Cepat & Akurat
          </span>
        </h2>
        <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mb-12">
          Pilih kategori usia di bawah ini untuk memulai tes adaptif bercabang secara mandiri tanpa pendaftaran awal.
        </p>

        {/* 2 BIG SELECTION CTA BUTTONS */}
        <div id="mulai-tes" tabIndex={-1} className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl scroll-mt-6">
          
          {/* Adult Version Button Card */}
          <button
            onClick={() => handleStartTest('tb40')}
            disabled={checkingSession || loadingType !== null}
            className="group relative p-6 rounded-2xl bg-card/90 border-2 border-border hover:border-primary/60 transition-all duration-300 hover:shadow-2xl hover:shadow-primary/10 text-left flex flex-col justify-between overflow-hidden cursor-pointer"
          >
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
              <User className="w-32 h-32 text-primary" />
            </div>
            <div>
              <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
                <User className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-foreground group-hover:text-primary transition-colors">
                Tes TB40 Dewasa
              </h3>
              <p className="text-xs text-primary font-semibold mt-1">Usia 15 Tahun ke Atas</p>
              <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
                Evaluasi adaptif bercabang untuk profesional, mahasiswa, dan dewasa muda.
              </p>
            </div>

            <div className="mt-8 pt-4 border-t border-border flex items-center justify-between text-xs font-semibold text-primary group-hover:text-primary">
              {loadingType === 'tb40' ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Memulai Sesi...
                </span>
              ) : (
                <>
                  <span>Mulai Tes Dewasa</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </div>
          </button>

          {/* Child Version Button Card */}
          <button
            onClick={() => handleStartTest('tb40anak')}
            disabled={checkingSession || loadingType !== null}
            className="group relative p-6 rounded-2xl bg-card/90 border-2 border-border hover:border-accent/60 transition-all duration-300 hover:shadow-2xl hover:shadow-accent/10 text-left flex flex-col justify-between overflow-hidden cursor-pointer"
          >
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
              <Users className="w-32 h-32 text-accent" />
            </div>
            <div>
              <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent mb-4 group-hover:scale-110 transition-transform">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-foreground group-hover:text-accent transition-colors">
                Tes TB40 Anak
              </h3>
              <p className="text-xs text-accent font-semibold mt-1">Usia di Bawah 15 Tahun</p>
              <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
                Bahasa dan ilustrasi disesuaikan untuk anak-anak, pelajar, serta observasi anak oleh orang tua.
              </p>
            </div>

            <div className="mt-8 pt-4 border-t border-border flex items-center justify-between text-xs font-semibold text-accent group-hover:text-accent">
              {loadingType === 'tb40anak' ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Memulai Sesi...
                </span>
              ) : (
                <>
                  <span>Mulai Tes Anak</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </div>
          </button>

        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-2xl mt-16 text-left">
          <div className="p-4 rounded-xl bg-card/50 border border-border backdrop-blur-sm">
            <ShieldCheck className="w-5 h-5 text-primary mb-2" />
            <h4 className="font-semibold text-sm text-foreground">Fast-Track Anonymous</h4>
            <p className="text-xs text-muted-foreground mt-1">Mulai tanpa isi form panjang. Lengkapi profil saat memasuki Tier 3.</p>
          </div>
          <div className="p-4 rounded-xl bg-card/50 border border-border backdrop-blur-sm">
            <Activity className="w-5 h-5 text-primary mb-2" />
            <h4 className="font-semibold text-sm text-foreground">Tersimpan Otomatis</h4>
            <p className="text-xs text-muted-foreground mt-1">Progres interaksi tersimpan di server secara real-time dengan konfirmasi timestamp.</p>
          </div>
          <div className="p-4 rounded-xl bg-card/50 border border-border backdrop-blur-sm">
            <Heart className="w-5 h-5 text-accent mb-2" />
            <h4 className="font-semibold text-sm text-foreground">Observer Mode</h4>
            <p className="text-xs text-muted-foreground mt-1">Isi tes untuk diri sendiri atau observasi orang lain/anak dengan kalimat dinamis.</p>
          </div>
        </div>

      </main>

      {activeSession && (
        <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
          <DialogContent className="bg-card text-foreground">
            <div className="flex items-center gap-3 text-warning">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                <RotateCcw className="w-6 h-6" />
              </div>
              <DialogTitle className="text-xl font-bold text-foreground">Tes Sebelumnya Belum Selesai</DialogTitle>
            </div>

            <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
              Anda memiliki sesi tes <span className="font-mono text-primary">({activeSession.id})</span> yang belum selesai. Jika memulai tes baru, sesi ini tetap bisa dibuka lewat menu Sesi.
            </DialogDescription>

            <div className="space-y-3 pt-2">
              <Button
                onClick={handleResumeSession}
                className="w-full bg-primary hover:bg-primary text-primary-foreground font-bold min-h-11 text-sm shadow-lg shadow-primary/20"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Lanjutkan Tes Saya
              </Button>
              <Button
                onClick={() => pendingType && executeNewSubmission(pendingType)}
                variant="outline"
                className="w-full border-border hover:bg-muted text-foreground min-h-11 text-sm"
              >
                Mulai Tes Baru
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Footer */}
      <footer className="relative z-10 border-t border-border bg-background py-6 text-center text-xs text-muted-foreground">
        © 2026 TB40 Insan Mustaqbal. Powered by API TB40 v0.3 Adaptive Engine.
      </footer>
    </div>
  )
}
