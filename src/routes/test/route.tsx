import { useState, useEffect, useRef } from 'react'
import { createFileRoute, Navigate, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { orgs, resolveOrg, findOrg } from '@/lib/orgs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  ArrowLeft,
  Loader2,
  AlertTriangle,
  WifiOff,
  CheckCircle2,
  User,
} from 'lucide-react'
import { getSubmission, submissionError, updateProfile } from '@/lib/api-client'
import { browserSession, clearActiveSubmission, saveSessionOrg } from '@/lib/submission-session'
import { SessionSwitcher } from '@/components/session-switcher'
import { ModeToggle } from '@/components/mode-toggle'
import { resolveQuestionPart } from '@/lib/tier3-questions'
import { loadRanking } from '@/lib/social-energy'
import type { Ranking } from '@/lib/social-energy'
import { WizardContext } from '@/lib/wizard-context'
import type { WizardContextType, WizardSubmission } from '@/lib/wizard-context'

export const Route = createFileRoute('/test')({
  component: TestLayout,
  validateSearch: (search: Record<string, unknown>): { id?: string; org?: string } => {
    return {
      id: search.id === undefined ? undefined : typeof search.id === 'string' ? search.id : '',
      org: findOrg(search.org)?.slug,
    }
  },
})

function TestLayout() {
  const { id, org } = Route.useSearch()
  return <TestSession key={JSON.stringify([id])} requestedId={id} initialOrg={org} />
}

function TestSession({ requestedId, initialOrg }: { requestedId?: string; initialOrg?: string }) {
  const navigate = useNavigate()
  // During a session switch the destination URL can update before the old
  // layout unmounts. Only the requested session may redirect to its step.
  const path = useRouterState({
    select: state => state.location.search.id === requestedId ? state.location.pathname : null,
  })
  const [ranking, setRanking] = useState<Ranking | null>(null)
  const [foreignSession, setForeignSession] = useState(false)

  const [submissionId, setSubmissionId] = useState<string | null>(null)
  const [submission, setSubmission] = useState<WizardSubmission | null>(null)
  const [schema, setSchema] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [autoSavePending, setAutoSavePending] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isOffline, setIsOffline] = useState(false)
  const [lastSavedTimestamp, setLastSavedTimestamp] = useState<string | null>(null)
  const [profileModalOpen, setProfileModalOpen] = useState(false)

  // Profile Gate form state
  const [subjectName, setSubjectName] = useState('')
  // Keep the initial link value as child steps change their search params.
  const [orgSlug, setOrgSlug] = useState<string | null | undefined>(initialOrg)
  const [ageVal, setAgeVal] = useState<number | ''>('')
  const [isObserver, setIsObserver] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)

  const sequenceNumberRef = useRef<number>(0)

  const currentTier = submission?.next_tier || submission?.current_tier || 'tier_1'
  const isComplete = submission?.status === 'complete'

  // The layout stays mounted when a step advances the session.
  useEffect(() => {
    setProfileModalOpen(submission?.next_tier === 'profile_required')
  }, [submission?.next_tier])

  useEffect(() => {
    if (isComplete && submissionId) clearActiveSubmission(submissionId)
  }, [isComplete, submissionId])

  useEffect(() => {
    const { ownedId, org } = browserSession(requestedId)
    if (!ownedId) {
      setLoading(false)
      if (requestedId) setForeignSession(true)
      else setErrorMsg('Tidak ada ID sesi tes. Silakan mulai tes dari halaman utama.')
      return
    }

    const controller = new AbortController()
    async function loadSubmissionData(id: string) {
      try {
        const data = await getSubmission(id, controller.signal)
        controller.signal.throwIfAborted()
        if (data.id !== id) {
          setErrorMsg(submissionError(data))
          return
        }
        const schemaData = await resolveQuestionPart(data, data.answers?.tier_3 ?? {}, data, controller.signal)
        controller.signal.throwIfAborted()
        setOrgSlug((current) => resolveOrg(data, current ?? undefined, org).slug)
        setSubmissionId(id)
        setRanking(loadRanking(id, data.answers?.tier_2))
        setSubmission(data)
        setLastSavedTimestamp(data.timestamp ? new Date(data.timestamp).toLocaleTimeString() : null)
        sequenceNumberRef.current = data.sequence_number || 0
        setSchema(schemaData)
      } catch (err) {
        if (controller.signal.aborted) return
        console.error('Error loading submission:', err)
        setErrorMsg('Gagal terhubung ke server API.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadSubmissionData(ownedId)
    return () => controller.abort()
  }, [requestedId])

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!submissionId || !subjectName.trim() || profileSaving) return
    setProfileSaving(true)
    try {
      const res = await updateProfile(submissionId, {
        subject_name: subjectName.trim(),
        org_id: orgSlug,
        age: typeof ageVal === 'number' ? ageVal : undefined,
        is_observer: isObserver,
      })
      if (res.next_tier !== 'tier_3' && !res.saved) {
        alert('Profil belum tersimpan. Silakan coba lagi.')
        return
      }

      try {
        if (res.org_id !== undefined) saveSessionOrg(submissionId, res.org_id)
      } catch (error) {
        console.warn('Lembaga tersimpan di server tetapi gagal disimpan di peramban.', error)
      }

      // The generic schema has no adaptive questions. Use the current session
      // if the profile response did not include the first part.
      const part = res.questions?.length ? res : await getSubmission(submissionId)
      if (part.next_tier !== 'tier_3' || !part.questions?.length) {
        alert('Pertanyaan Tier 3 belum tersedia. Silakan muat ulang halaman.')
        return
      }
      setSchema(part)
      setSubmission((prev) => ({ ...prev, ...res, ...part }))
      if (part.sequence_number) sequenceNumberRef.current = part.sequence_number
      navigate({ to: '/test/step-3', search: { id: submissionId } })
    } catch (err) {
      console.error('Profile update error:', err)
      alert('Gagal mengupdate profil. Silakan coba lagi.')
    } finally {
      setProfileSaving(false)
    }
  }

  const ctx: WizardContextType = {
    submissionId,
    ranking,
    setRanking,
    submission,
    setSubmission,
    schema,
    setSchema,
    loading,
    submitting,
    setSubmitting,
    setAutoSavePending,
    isOffline,
    setIsOffline,
    lastSavedTimestamp,
    setLastSavedTimestamp,
    sequenceNumberRef,
    currentTier,
    isComplete,
    profileModalOpen,
    setProfileModalOpen,
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4">
        <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground text-sm font-medium">Memuat Sesi Tes Adaptif...</p>
      </div>
    )
  }

  if (foreignSession && requestedId) {
    return (
      <main className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4 text-center">
        <h1 className="text-2xl font-bold mb-2">Sesi ini bukan milikmu</h1>
        <p className="text-muted-foreground text-sm max-w-md mb-6">
          Sesi ini tidak terdaftar di peramban kamu. Kamu bisa melihat laporannya atau memulai tes baru.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={() => navigate({ to: '/result', search: { id: requestedId } })}>
            Kembali ke laporan
          </Button>
          <Button onClick={() => navigate({ to: '/' })}>Mulai tes baru</Button>
        </div>
      </main>
    )
  }

  if (errorMsg && !submission) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4 text-center">
        <div className="p-4 rounded-full bg-rose-500/10 border border-rose-500/20 text-danger mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <SessionSwitcher />
        <h2 className="text-2xl font-bold text-foreground mb-2 mt-3">Terjadi Kesalahan Sesi</h2>
        <p className="text-muted-foreground text-sm max-w-md mb-6">{errorMsg}</p>
        <Button onClick={() => navigate({ to: '/' })} className="bg-primary hover:bg-primary text-primary-foreground font-bold">
          Kembali ke Halaman Utama
        </Button>
      </div>
    )
  }

  if (isComplete && submissionId) {
    return <Navigate to="/result" search={{ id: submissionId }} replace />
  }

  // The API tier describes missing answers, not the presentation order.
  const early = currentTier === 'tier_1' || currentTier === 'tier_2'
  const step = early && !ranking ? '/test/step-1'
    : early || currentTier === 'profile_required' ? '/test/step-2'
    : '/test/step-3'
  const editingRanking = early && path === '/test/step-1'
  const inWizard = path === '/test' || path?.startsWith('/test/')
  if (inWizard && submissionId && path !== step && !editingRanking) {
    return <Navigate to={step} search={{ id: submissionId }} replace />
  }

  return (
    <WizardContext.Provider value={ctx}>
      <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-primary selection:text-white">

        {isOffline && (
          <div className="bg-amber-500/20 border-b border-amber-500/30 px-4 py-2 text-center text-xs text-warning flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4 animate-pulse" />
            <span>Koneksi Terputus — Mencoba menyimpan jawaban ke server di latar belakang...</span>
          </div>
        )}

        <header className="border-b border-border bg-card/60 backdrop-blur-md px-4 py-3 flex flex-wrap gap-2 items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate({ to: '/' })} className="text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="font-bold text-sm sm:text-base text-foreground">
                {submission?.type === 'tb40anak' ? 'Tes TB40 Anak' : 'Tes TB40 Dewasa'}
              </h1>
              <p className="text-xs text-muted-foreground">
                ID: <span className="font-mono text-primary">{submissionId}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {lastSavedTimestamp && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs text-muted-foreground bg-muted/60 border border-border">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                Tersimpan {lastSavedTimestamp}
              </span>
            )}
            <SessionSwitcher currentId={submissionId} disabled={submitting || profileSaving || autoSavePending} />
            <ModeToggle />
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              {early && (editingRanking ? 'Langkah 1 / 3' : 'Langkah 2 / 3')}
              {currentTier === 'profile_required' && 'Gate Profil'}
              {currentTier === 'tier_3' && !isComplete && 'Tier 3 (18 Sub-Grup)'}
              {currentTier === 'tier_4' && !isComplete && 'Tier 4 (Presisi)'}
              {isComplete && 'Selesai 100%'}
            </span>
          </div>
        </header>

        <main className="flex-1 container mx-auto px-4 py-8 max-w-3xl flex flex-col items-center">
          <Outlet />
        </main>

        <Dialog open={profileModalOpen} onOpenChange={setProfileModalOpen}>
          <DialogContent className="bg-card border-border text-foreground max-w-md max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <div className="w-10 h-10 rounded-xl bg-primary/20 text-primary flex items-center justify-center mb-2">
                <User className="w-5 h-5" />
              </div>
              <DialogTitle className="text-xl font-bold text-foreground">
                Lengkapi Profil untuk Membuka Tier 3
              </DialogTitle>
              <DialogDescription className="text-muted-foreground text-xs mt-1">
                Selamat! Anda telah menyelesaikan Tier 1 & Tier 2. Masukkan nama dan data profil Anda untuk membuka analisis pendalaman 18 sub-grup.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleProfileSubmit} className="space-y-4 py-2">
              <div className="p-3 rounded-xl bg-muted/60 border border-border space-y-2">
                <Label className="text-xs font-semibold text-muted-foreground">Target Subjek Penilaian</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" aria-pressed={!isObserver} variant={!isObserver ? 'default' : 'outline'} onClick={() => setIsObserver(false)}
                    className={`text-xs h-auto min-h-9 whitespace-normal ${!isObserver ? 'bg-primary hover:bg-primary text-primary-foreground font-bold' : 'border-muted-foreground text-foreground'}`}>
                    Diri Sendiri
                  </Button>
                  <Button type="button" aria-pressed={isObserver} variant={isObserver ? 'default' : 'outline'} onClick={() => setIsObserver(true)}
                    className={`text-xs h-auto min-h-9 whitespace-normal ${isObserver ? 'bg-primary hover:bg-primary text-primary-foreground font-bold' : 'border-muted-foreground text-foreground'}`}>
                    Orang Lain / Anak
                  </Button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="subjectName" className="text-xs font-semibold text-muted-foreground">
                  {isObserver ? 'Nama Subjek yang Diamati' : 'Nama Lengkap Anda'} *
                </Label>
                <Input id="subjectName" value={subjectName} onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="Contoh: Ahmad Budi" required className="bg-muted border-muted-foreground text-foreground" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profileOrg" className="text-xs font-semibold text-muted-foreground">Lembaga</Label>
                <Select value={orgSlug ?? 'none'} onValueChange={(value) => setOrgSlug(value === 'none' ? null : value)}>
                  <SelectTrigger id="profileOrg" className="w-full border-muted-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Tanpa lembaga</SelectItem>
                    {orgs.map((org) => <SelectItem key={org.slug} value={org.slug}>{org.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ageVal" className="text-xs font-semibold text-muted-foreground">Usia (Tahun) - Opsional</Label>
                <Input id="ageVal" type="number" value={ageVal}
                  onChange={(e) => setAgeVal(e.target.value ? parseInt(e.target.value, 10) : '')}
                  placeholder="Contoh: 25" className="bg-muted border-muted-foreground text-foreground text-xs" />
              </div>
              <DialogFooter className="pt-4">
                <Button type="submit" disabled={profileSaving || !subjectName.trim()}
                  className="w-full bg-primary hover:bg-primary text-primary-foreground font-bold py-5">
                  {profileSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Buka & Lanjut ke Tier 3'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </WizardContext.Provider>
  )
}
