import { useState, useEffect, useMemo } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Sparkles,
  Flame,
  Brain,
  Share2,
  Copy,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Heart,
  Briefcase,
  GraduationCap,
  ShieldAlert,
  Loader2,
  Lock,
  Printer,
  Search,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { resolveOrg } from '@/lib/orgs'
import { loadReport } from '@/lib/report'
import { rememberSubmission } from '@/lib/submission-session'
import { evaluateStep, submissionError, updateContact } from '@/lib/api-client'
import { SessionSwitcher } from '@/components/session-switcher'
import { ModeToggle } from '@/components/mode-toggle'
import { PrintFooter, useReportPrint } from '@/components/print-report'
import { dominantDomain, participantDetails } from '@/lib/participant'
import { ParticipantCard } from '@/components/participant-card'
import { ScoreLegend } from '@/components/score-legend'
import { DomainChart } from '@/components/domain-chart'
import { Tb40SvgChart } from '@/components/tb40-svg-chart'
import type { BakatRow } from '@/components/bakat-data-table'
import { BakatDataTable } from '@/components/bakat-data-table'

export const Route = createFileRoute('/result')({
  component: ResultRoute,
  validateSearch: (search: Record<string, unknown>): Record<string, string | undefined> => {
    const params: Record<string, string | undefined> = {}
    for (const key of ['id', 'tier', 'type', 'name', 't1', 't2', 't3', 't4', 'version', 'org']) {
      const value = search[key]
      if (value !== undefined) {
        params[key] = typeof value === 'string' || typeof value === 'number' ? String(value) : ''
      }
    }
    return params
  },
})

function ResultRoute() {
  const search = Route.useSearch()
  return <ResultPage key={JSON.stringify(search)} searchParams={search} />
}

function ResultPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const navigate = useNavigate()
  const { snapshot } = useReportPrint()
  const [report, setReport] = useState<Awaited<ReturnType<typeof loadReport>> | null>(null)
  const [failed, setFailed] = useState(false)
  const reportData = report?.data
  const preliminary = reportData?.halfway_report?.preliminary_results
  const egoWarning = reportData?.result?.ego_warning || preliminary?.ego_warning
  const rankedCategories = reportData?.result?.ranked_categories || preliminary?.ranked_categories
  const heartLanguage = reportData?.result?.highest_bahasa_hati
  const neglectWarnings = reportData?.result?.lalai_warnings || preliminary?.lalai_warnings || []
  const excessWarnings = reportData?.result?.lebih_warnings || preliminary?.lebih_warnings || []
  const ownedId = report?.ownedId
  const activeSessionId = report?.resumeId
  const org = resolveOrg(reportData, searchParams.org, report?.org)
  const legacyBadge = ['v0.1', '1'].includes(searchParams.version ?? '') ? 'Versi v0.1 (40 Pilar)'
    : ['v0.2', '2'].includes(searchParams.version ?? '') ? 'Versi v0.2 (Adaptif)' : null
  const [svgMode, setSvgMode] = useState<'ranked' | 'actual'>('ranked')

  // QR Code & Share Modal State
  const [shareModalOpen, setShareModalOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  // Data Conflict Resolution State (DB vs URL)
  const [conflictModalOpen, setConflictModalOpen] = useState(false)
  const dbSubmissionData = reportData

  // Tier 2 Contact Lock State
  const [contactModalOpen, setContactModalOpen] = useState(false)
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactSaving, setContactSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function fetchReport() {
      try {
        const loaded = await loadReport(searchParams)
        if (cancelled) return
        setReport(loaded)
        if (searchParams.t3 && searchParams.tier === '2' && loaded.data?.halfway_report?.completion_percentage > 50) {
          setConflictModalOpen(true)
        }
      } catch (error) {
        console.error('Gagal memuat laporan.', error)
        if (!cancelled) setFailed(true)
      }
    }
    void fetchReport()
    return () => { cancelled = true }
  }, [searchParams])

  const child = (reportData?.type || searchParams.type) === 'tb40anak'
  const name = reportData ? reportData.subject_name?.trim() : searchParams.name?.trim()
  const displaySubjectName = name || (child ? 'Kamu' : 'Anda')
  const details = participantDetails(reportData)
  const domain = dominantDomain(rankedCategories?.[0])
  const DomainIcon = domain && { Karsa: Flame, Cipta: Brain, Rasa: Heart }[domain]
  const summary = reportData?.result?.ringkasan_kepribadian || preliminary?.ringkasan_kepribadian

  const pillars: Array<{ id: string; name: string; score: number }> | undefined = reportData?.result?.pillars_40
  const precisionComplete = pillars?.length === 40
  const tier3Complete = reportData?.halfway_report?.completed_tiers?.includes('tier_3') || reportData?.status === 'complete'
  const currentTier = precisionComplete ? '4' : tier3Complete ? '3'
    : String(searchParams.tier || reportData?.current_tier || '3').replace(/^tier_/, '')
  const [startingPrecision, setStartingPrecision] = useState(false)

  async function startPrecision() {
    if (!ownedId || startingPrecision) return
    setStartingPrecision(true)
    try {
      // The server merges with stored answers, including any partial Tier 4.
      const next = await evaluateStep(ownedId, { request_precision: true, answers: {} })
      if (!next.saved || next.next_tier !== 'tier_4' || !next.questions?.length) {
        toast.error(`Presisi Tier 4 belum bisa dibuka. ${submissionError(next)}`)
        return
      }
      try {
        rememberSubmission(ownedId)
      } catch (error) {
        console.warn('Gagal menandai sesi Presisi sebagai aktif.', error)
        toast.error('Penyimpanan peramban tidak tersedia. Gunakan tautan laporan untuk melanjutkan.')
      }
      await navigate({ to: '/test/step-3', search: { id: ownedId } })
    } finally {
      setStartingPrecision(false)
    }
  }

  // Generate Explicit Shorthand Share URL for current tier
  const currentShareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tb40.insanmustaqbal.or.id'
    const url = new URL(`${origin}/result`)
    
    if (report?.id) url.searchParams.set('id', report.id)
    if (org.slug) url.searchParams.set('org', org.slug)
    url.searchParams.set('tier', String(currentTier).replace('tier_', ''))
    url.searchParams.set('type', reportData?.type || searchParams.type || 'tb40')
    if (searchParams.t1) url.searchParams.set('t1', searchParams.t1)
    if (searchParams.t2) url.searchParams.set('t2', searchParams.t2)
    if (searchParams.t3) url.searchParams.set('t3', searchParams.t3)
    if (searchParams.t4) url.searchParams.set('t4', searchParams.t4)

    return url.toString()
  }, [report?.id, org.slug, reportData, searchParams, currentTier])

  // Copy share URL to clipboard
  const handleCopyShareLink = () => {
    navigator.clipboard.writeText(currentShareUrl)
    setCopied(true)
    toast.success('Link hasil laporan berhasil disalin!')
    setTimeout(() => setCopied(false), 3000)
  }

  // Handle Contact Lock Save (Tier 2 Contact Form)
  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ownedId) return
    setContactSaving(true)
    try {
      const res = await updateContact(ownedId, { email: contactEmail, phone: contactPhone })
      if (res && res.saved) {
        toast.success('Kontak berhasil disimpan & data aman!')
        setContactModalOpen(false)
      }
    } catch (err) {
      console.error(err)
      toast.error('Gagal menyimpan kontak.')
    } finally {
      setContactSaving(false)
    }
  }

  // Career & Education Compilation Recommendations based on traits
  const careerRecommendations = useMemo(() => {
    return [
      { role: 'Manajer Operasional & Eksekutor Proyek', desc: 'Cocok dengan karakter Karsa tinggi yang menyukai tindakan eksekusi nyata.' },
      { role: 'Analis Sistem & Konsultan Strategi', desc: 'Cocok dengan kecenderungan Cipta dan analisis logika yang kuat.' },
      { role: 'Pengembang Sumber Daya Manusia (HRD / Counselor)', desc: 'Cocok dengan kepekaan Rasa dan kemampuan empati pelayanan.' },
    ]
  }, [])

  const educationRecommendations = useMemo(() => {
    return [
      { major: 'Teknik Industri / Manajemen Operasional', desc: 'Mengoptimalkan bakat pengorganisasian dan penyelesaian tugas.' },
      { major: 'Ilmu Komputer / Data Science', desc: 'Mengasah kemampuan berpikir kritis dan formulasi gagasan.' },
      { major: 'Psikologi / Hubungan Masyarakat', desc: 'Mengembangkan kecerdasan interpersonal dan empati sosial.' },
    ]
  }, [])

  if (!report && !failed) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4">
        <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground text-sm font-medium">Memuat Laporan Hasil Bakat...</p>
      </div>
    )
  }

  if (!reportData && ![searchParams.t1, searchParams.t2, searchParams.t3, searchParams.t4].some(Boolean)) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4 text-center">
        <div className="p-4 rounded-full bg-card border border-border text-muted-foreground mb-4">
          <Search className="w-10 h-10 text-primary" />
        </div>
        <SessionSwitcher />
        <h2 className="text-2xl font-bold text-foreground mb-2 mt-3">Laporan Belum Ditemukan</h2>
        <p className="text-muted-foreground text-sm max-w-md mb-8">
          Laporan belum tersedia. Periksa tautan yang kamu terima atau mulai tes baru.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-md">
          <Button
            onClick={() => navigate({ to: '/' })}
            className="bg-primary hover:bg-primary text-primary-foreground font-bold py-5"
          >
            Mulai Tes Dewasa
          </Button>
          <Button
            onClick={() => navigate({ to: '/' })}
            className="bg-primary hover:bg-primary text-primary-foreground font-bold py-5"
          >
            Mulai Tes Anak
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="print-report min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-primary selection:text-primary-foreground">
      
      {/* Floating Active Session Resume Banner */}
      {activeSessionId && (
        <div className="print:hidden bg-card border-b border-border px-4 py-2.5 backdrop-blur-md flex items-center justify-between text-xs">
          <span className="text-primary font-medium">
            Ada sesi aktif lain di peramban ini.
          </span>
          <Button
            size="sm"
            onClick={() => navigate({ to: '/test', search: { id: activeSessionId } })}
            className="bg-primary text-primary-foreground font-bold hover:bg-primary text-xs h-7"
          >
            Buka sesi aktif <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Button>
        </div>
      )}

      {/* Header Bar */}
      <header className="print:hidden border-b border-border bg-card px-4 py-3 flex flex-wrap gap-2 items-center justify-between sm:sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" aria-label="Kembali ke beranda" onClick={() => navigate({ to: '/' })} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="font-bold text-sm sm:text-base text-foreground wrap-anywhere">
              Laporan Hasil Bakat TB40 — {displaySubjectName}
            </h1>
            {org.name && <p className="text-sm font-semibold">{org.name}</p>}
            <p className="text-xs text-muted-foreground">
              {legacyBadge ? (
                <span className="text-warning font-medium">ℹ️ {legacyBadge}</span>
              ) : (
                <>Tier {currentTier} • Versi {child ? 'Anak' : 'Dewasa'}</>
              )}
            </p>
          </div>
        </div>

        {/* Share Button for Current Tier */}
        <div className="flex flex-wrap items-center gap-2">
          <SessionSwitcher currentId={ownedId} disabled={startingPrecision} />
          <Button
            onClick={() => setShareModalOpen(true)}
            className="bg-primary hover:bg-primary text-primary-foreground font-bold text-xs"
          >
            <Share2 className="w-3.5 h-3.5 mr-1.5" />
            <span>Bagikan<span className="max-sm:sr-only"> Hasil Tier {currentTier}</span></span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Cetak laporan"
            onClick={() => window.print()}
            className="border-border text-muted-foreground hover:text-foreground"
          >
            <Printer className="w-4 h-4" />
          </Button>
          <ModeToggle />
        </div>
      </header>

      {snapshot && (
        <header className="hidden print:flex justify-between gap-4 border-b-2 pb-3 mb-4 text-sm font-semibold">
          <span>Laporan Hasil Bakat TB40</span>
          <span>Dicetak {snapshot.date}</span>
        </header>
      )}
      <main className="flex-1 container mx-auto px-4 py-8 max-w-4xl space-y-8">
        <ParticipantCard name={displaySubjectName} child={child} tier={currentTier} org={org.name} {...details} />

        {/* Calling Card Title Banner */}
        <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-sm text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="text-xs font-extrabold tracking-wider uppercase text-primary">
              Judul Panggilan Karakter
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">
              {reportData?.result?.julukan || reportData?.result?.panggilan || reportData?.halfway_report?.preliminary_results?.julukan || reportData?.halfway_report?.preliminary_results?.panggilan || 'Sang Pelaksana Tangguh & Tekun'}
            </h2>
            <p className="text-foreground text-sm max-w-xl leading-relaxed font-medium">
              {summary
                ? `${displaySubjectName} ${summary.replace(/^Memiliki /, 'memiliki ')}`
                : `Gambaran karakter utama ${displaySubjectName} dalam mengeksekusi tugas, berinteraksi, dan mengoptimalkan potensi bakat.`}
            </p>
          </div>
          {DomainIcon && (
            <div className="shrink-0 rounded-2xl border border-border bg-muted p-4 text-center">
              <DomainIcon aria-hidden className="mx-auto size-10 text-primary" />
              <p className="mt-2 text-xs font-bold text-foreground">Dominan: {domain}</p>
            </div>
          )}
        </div>

        {/* Extreme Ego / Energy Warning Banner */}
        {egoWarning && (
          <div className="bg-warning/5 border border-warning rounded-2xl p-6 flex items-start gap-4">
            <div className="p-3 rounded-xl bg-warning/10 text-warning shrink-0 mt-0.5">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-warning text-base">
                ⚠️ {egoWarning.title}
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {egoWarning.definisi}
              </p>
              <p className="text-xs font-semibold text-warning pt-1">
                💡 Solusi Perbaikan: {egoWarning.solusi_perbaiki}
              </p>
            </div>
          </div>
        )}

        {/* Gaya Belajar & Bahasa Hati Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-2 print:gap-3">
          <div className="bg-card border border-border rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-muted-foreground">Gaya Belajar Utama</h3>
                <h4 className="text-lg font-bold text-foreground">
                  {reportData?.result?.highest_gaya_belajar_arab || reportData?.result?.highest_gaya_belajar || reportData?.halfway_report?.preliminary_results?.highest_gaya_belajar || 'Kinestetik & Eksperimen Langsung'}
                </h4>
              </div>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {reportData?.result?.highest_gaya_belajar_tempat || `${displaySubjectName} paling efektif menyerap informasi melalui praktik langsung, uji coba eksperimen, dan keterlibatan fisik.`}
            </p>
          </div>

          <div className="bg-card border border-border rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-muted text-danger border border-border">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-muted-foreground">Bahasa Hati Utama</h3>
                <h4 className="text-lg font-bold text-foreground">
                  {typeof heartLanguage === 'object'
                    ? (heartLanguage?.bahasa_hati || heartLanguage?.category_name || 'Pertolongan Nyata (Acts of Service)')
                    : (heartLanguage || 'Pertolongan Nyata (Acts of Service)')}
                </h4>
              </div>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {displaySubjectName} merasa paling dihargai dan termotivasi ketika menerima aksi bantuan nyata dan dukungan praktis.
            </p>
          </div>
        </div>

        {/* 6 DOMAIN BAR GRAPH SECTION */}
        {rankedCategories && (
          <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-foreground">Pemetaan 6 Kategori Bakat Utama</h3>
              <span className="text-xs text-primary font-semibold font-mono">Tier 2 Verified</span>
            </div>
            
            <DomainChart rankedCategories={rankedCategories} />
          </div>
        )}

        {/* 18 Sub-Grup Bakat Data Table (TanStack Table) */}
        {(() => {
          const resData = reportData?.result || reportData?.halfway_report?.preliminary_results
          const topBakat = resData?.bakat_kekuatan || resData?.top_subgroups_18
          const weakBakat = resData?.bakat_kelemahan || resData?.weak_subgroups_18
          if ((!topBakat || topBakat.length === 0) && (!weakBakat || weakBakat.length === 0)) return null

          const toRows = (items?: any[]): BakatRow[] =>
            (items || []).map((item: any, i: number) => ({
              id: item.id || `bakat_${i}`,
              rank: i + 1,
              name: item.name || item.nama || '—',
              score: item.score ?? 0,
              groupName: item.group_name || item.groupName || '—',
              level: item.kekuatan || '',
            }))

          const strengthRows = toRows(topBakat)
          const weaknessRows = toRows(weakBakat)

          return (
            <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 space-y-6">
              <div>
                <span className="text-xs font-bold text-primary uppercase tracking-wider">Pendalaman 18 Sub-Grup</span>
                <h3 className="text-2xl font-bold text-foreground mt-1">Profil Kekuatan & Kelemahan Bakat</h3>
                <p className="print:hidden text-sm text-muted-foreground mt-1">
                  Tabel interaktif 18 indikator bakat — bisa diurutkan, difilter, dan dijelajahi per sub-grup.
                </p>
              </div>

              {strengthRows.length > 0 && weaknessRows.length > 0 ? (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 print:block print:space-y-3">
                  <div className="bg-background/60 rounded-2xl border border-border p-4">
                    <BakatDataTable
                      data={strengthRows}
                      title="Kekuatan Bakat"
                      subtitle={`${strengthRows.length} bakat dengan skor tertinggi`}
                      variant="kekuatan"
                      pageSize={5}
                    />
                  </div>
                  <div className="bg-background/60 rounded-2xl border border-border p-4">
                    <BakatDataTable
                      data={weaknessRows}
                      title="Area Pengembangan"
                      subtitle={`${weaknessRows.length} bakat dengan skor terendah`}
                      variant="kelemahan"
                      pageSize={5}
                    />
                  </div>
                </div>
              ) : (
                <div className="bg-background/60 rounded-2xl border border-border p-4">
                  <BakatDataTable
                    data={strengthRows.length > 0 ? strengthRows : weaknessRows}
                    title={strengthRows.length > 0 ? "Kekuatan Bakat" : "Area Pengembangan"}
                    variant={strengthRows.length > 0 ? "kekuatan" : "kelemahan"}
                    pageSize={10}
                  />
                </div>
              )}
            </div>
          )
        })()}

        {/* TB40 Tree SVG Chart (v0.1 template with local color injection) */}
        {(() => {
          const resData = reportData?.result || reportData?.halfway_report?.preliminary_results
          if (!resData) return null
          return (
            <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap gap-3 items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-primary uppercase tracking-wider">Peta Bakat TB40</span>
                  <h3 className="text-xl font-bold text-foreground mt-1">Diagram Struktur Bakat (40 Pilar)</h3>
                </div>
                <div className="print:hidden flex rounded-xl bg-muted p-1 border border-border">
                  <button
                    aria-pressed={svgMode === 'ranked'}
                    onClick={() => setSvgMode('ranked')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      svgMode === 'ranked' ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Rangking
                  </button>
                  <button
                    aria-pressed={svgMode === 'actual'}
                    onClick={() => setSvgMode('actual')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      svgMode === 'actual' ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Alami
                  </button>
                </div>
              </div>
              <ScoreLegend ranked={svgMode === 'ranked'} structure />
              <div className="print:p-0 print:border-0 print:overflow-visible w-full flex justify-center p-4 bg-background rounded-2xl border border-border overflow-x-auto">
                <Tb40SvgChart
                  result={resData}
                  template={svgMode === 'actual' ? 'tb40.svg' : 'tb40byRank.svg'}
                  className="w-full max-w-2xl print:max-w-none"
                />
              </div>
            </div>
          )
        })()}

        {precisionComplete && (
          <section aria-labelledby="pillar-scores" className="bg-card text-card-foreground border border-border rounded-3xl p-6 sm:p-8 space-y-4 print:break-inside-avoid">
            <h3 id="pillar-scores" className="text-xl font-bold">Skor Presisi 40 Pilar</h3>
            <dl className="grid gap-x-6 sm:grid-cols-2 print:grid-cols-2">
              {pillars.map((pillar) => (
                <div key={pillar.id} className="flex items-center justify-between gap-2 border-b border-border py-2 text-sm print:py-1">
                  <dt className="first-letter:uppercase">{pillar.name}</dt>
                  <dd className="font-bold tabular-nums text-primary">{pillar.score}%</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Peringatan Karakter Tercela (Potensi Lalai vs Berlebihan) */}
        {neglectWarnings.length > 0 && (
          <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 space-y-6">
            <div>
              <span className="text-xs font-bold text-warning uppercase tracking-wider">Peta Kesadaran Diri & Solusi</span>
              <h3 className="text-2xl font-bold text-foreground mt-1">Peringatan Karakter Tercela & Solusi Perbaiki</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Peta potensi perilaku tercela yang dapat muncul apabila bakat terkuat tidak dikendalikan dengan nilai moral dan agama.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-2 print:gap-3">
              
              {/* Potensi Lalai */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-warning flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-warning" /> Potensi Akibat Lalai (Laxity)
                </h4>
                <div className="space-y-3">
                  {neglectWarnings.map((w: any, i: number) => (
                    <div key={i} className="p-4 rounded-xl bg-muted/40 border border-border space-y-1.5 print:space-y-1">
                      <div className="flex flex-wrap gap-1 justify-between items-center">
                        <h5 className="font-bold text-sm text-warning">{w.nama || w.category_name}</h5>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">{w.category_name}</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{w.definisi}</p>
                      <p className="text-xs font-semibold text-primary pt-1">✅ {w.solusi_perbaiki}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Potensi Berlebihan */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-danger flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-danger" /> Potensi Akibat Berlebihan (Excess)
                </h4>
                <div className="space-y-3">
                  {excessWarnings.map((w: any, i: number) => (
                    <div key={i} className="p-4 rounded-xl bg-muted/40 border border-border space-y-1.5 print:space-y-1">
                      <div className="flex flex-wrap gap-1 justify-between items-center">
                        <h5 className="font-bold text-sm text-danger">{w.nama || w.category_name}</h5>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">{w.category_name}</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{w.definisi}</p>
                      <p className="text-xs font-semibold text-primary pt-1">✅ {w.solusi_perbaiki}</p>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Dynamic Career & Educational Guidance Compilation */}
        <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 space-y-6">
          <div>
            <span className="text-xs font-bold text-primary uppercase tracking-wider">Rekomendasi Kompilasi Bakat</span>
            <h3 className="text-2xl font-bold text-foreground mt-1">Panduan Karir & Pendidikan</h3>
            <p className="print:hidden text-sm text-muted-foreground mt-1">
              Rekomendasi bidang profesi dan jurusan studi yang paling sesuai dengan profil bakat {displaySubjectName}.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-2 print:gap-3">
            
            {/* Dynamic Career Recommendations */}
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-primary flex items-center gap-2">
                <Briefcase className="w-4 h-4" /> Rekomendasi Karir & Profesi
              </h4>
              <div className="flex flex-wrap gap-2 print:gap-1">
                {(reportData?.result?.recommended_profesi || reportData?.halfway_report?.preliminary_results?.recommended_profesi || careerRecommendations.map(c => c.role)).map((role: string, i: number) => {
                  const emojis = ['💼', '🏗️', '📊', '🎯', '🔬', '🎨', '⚖️', '🏥', '💡', '📈']
                  return (
                    <span key={i} className="px-3 py-1.5 print:px-1 print:py-0.5 rounded-xl bg-muted border border-border text-foreground font-semibold text-xs">
                      <span className="print:hidden">{emojis[i % emojis.length]} </span>{role}
                    </span>
                  )
                })}
              </div>
            </div>

            {/* Dynamic Education Recommendations */}
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-primary flex items-center gap-2">
                <GraduationCap className="w-4 h-4" /> Rekomendasi Jurusan & Studi
              </h4>
              <div className="flex flex-wrap gap-2 print:gap-1">
                {(reportData?.result?.recommended_jurusan || reportData?.halfway_report?.preliminary_results?.recommended_jurusan || educationRecommendations.map(e => e.major)).map((major: string, i: number) => {
                  const emojis = ['🎓', '📚', '🧪', '💻', '🌍', '🧠', '📐', '🌱', '🩺', '🎭']
                  return (
                    <span key={i} className="px-3 py-1.5 print:px-1 print:py-0.5 rounded-xl bg-muted border border-border text-foreground font-semibold text-xs">
                      <span className="print:hidden">{emojis[i % emojis.length]} </span>{major}
                    </span>
                  )
                })}
              </div>
            </div>

          </div>
        </div>

        {/* Tier 2 Contact Lock Prompt Banner (If Tier 2) */}
        {ownedId && currentTier === '2' && (
          <div className="print:hidden bg-card border border-primary/40 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/20 text-primary">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-foreground">Kunci & Amankan Jawaban {displaySubjectName}</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Masukkan email atau WhatsApp untuk mengamankan data tes agar bisa dilanjutkan kapan saja.
                </p>
              </div>
            </div>
            <Button
              onClick={() => setContactModalOpen(true)}
              className="bg-primary hover:bg-primary text-primary-foreground font-bold shrink-0 text-xs"
            >
              Amankan Jawaban Sesi Ini
            </Button>
          </div>
        )}

        {/* TIER 4 PRECISION MODE CTA CARD */}
        {ownedId && tier3Complete && !precisionComplete && (
          <div className="print:hidden p-6 rounded-2xl bg-card text-card-foreground border border-primary flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary text-primary-foreground">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-foreground">Ingin Mengasah Presisi 40 Pilar Bakat?</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tingkatkan analisis ke Presisi Mode Tier 4 untuk menyesuaikan skor 40 pilar bakat secara spesifik.
                </p>
              </div>
            </div>
            <Button
              disabled={startingPrecision}
              onClick={startPrecision}
              className="bg-primary text-primary-foreground hover:bg-primary hover:underline font-bold whitespace-normal h-auto text-sm py-3 px-4 w-full sm:w-auto sm:max-w-xs"
            >
              {startingPrecision ? 'Memuat pertanyaan…' : reportData?.status === 'incomplete'
                ? 'Lanjutkan Presisi Mode Tier 4 (40 Pilar)' : 'Presisi Mode Tier 4 (40 Pilar) 🎯'}
            </Button>
          </div>
        )}
      </main>
      <PrintFooter />

      {/* SHARE RESULT & QR CODE MODAL */}
      <Dialog open={shareModalOpen} onOpenChange={setShareModalOpen}>
        <DialogContent className="bg-card border-border text-foreground max-w-md text-center">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-foreground">
              Bagikan Hasil Laporan Tier {currentTier}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs mt-1">
              {org.name && <span className="block font-semibold">{org.name}</span>}
              Bagikan tautan laporan ini atau pindai kode QR di bawah.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 flex flex-col items-center gap-4">
            {/* Dynamic QR Code */}
            <div className="p-4 bg-white rounded-2xl shadow-xl">
              <QRCodeSVG value={currentShareUrl} size={160} />
            </div>

            {/* Explicit Share URL Input */}
            <div className="w-full space-y-2">
              <Label className="text-xs text-muted-foreground">Explicit Share URL (Shortened)</Label>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={currentShareUrl}
                  className="bg-muted border-muted-foreground text-xs font-mono text-foreground"
                />
                <Button onClick={handleCopyShareLink} aria-label="Salin tautan" className="bg-primary hover:bg-primary text-primary-foreground font-bold shrink-0">
                  {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* TIER 2 CONTACT LOCK DIALOG */}
      <Dialog open={contactModalOpen} onOpenChange={setContactModalOpen}>
        <DialogContent className="bg-card border-border text-foreground max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-foreground">Amankan Jawaban Tes</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs">
              Masukkan email atau nomor ponsel untuk mengamankan data dan melanjutkan ke Tier 3 di perangkat mana pun.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleContactSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Alamat Email</Label>
              <Input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="nama@email.com"
                className="bg-muted border-muted-foreground text-foreground text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Nomor WhatsApp / HP</Label>
              <Input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+6281234567890"
                className="bg-muted border-muted-foreground text-foreground text-xs"
              />
            </div>
            <DialogFooter className="pt-2">
              <Button type="submit" disabled={contactSaving} className="w-full bg-primary font-bold text-primary-foreground">
                {contactSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Simpan & Amankan Data'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DATA CONFLICT RESOLUTION DIALOG (DB vs URL) */}
      <Dialog open={conflictModalOpen} onOpenChange={setConflictModalOpen}>
        <DialogContent className="bg-card border-border text-foreground max-w-lg">
          <DialogHeader>
            <div className="w-10 h-10 rounded-xl bg-warning/10 text-warning flex items-center justify-center mb-2">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <DialogTitle className="text-xl font-bold text-foreground">
              Perbedaan Data Versi Database vs URL
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs mt-1">
              Ditemukan data tersimpan di server database PocketBase yang lebih lengkap dibanding parameter URL ini.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3 py-3 text-xs">
            <div className="p-3 rounded-xl bg-primary/10 border border-primary/30 space-y-1">
              <span className="font-bold text-primary block">Versi Database Server ⭐</span>
              <p className="text-muted-foreground">Kelengkapan: <strong>{dbSubmissionData?.halfway_report?.completion_percentage || 100}%</strong></p>
              <p className="text-muted-foreground text-[10px]">Tersimpan: {dbSubmissionData?.timestamp ? new Date(dbSubmissionData.timestamp).toLocaleString() : 'Terbaru'}</p>
            </div>
            <div className="p-3 rounded-xl bg-muted border border-border space-y-1">
              <span className="font-bold text-muted-foreground block">Versi Parameter URL</span>
              <p className="text-muted-foreground">Kelengkapan: <strong>50% (Tier 2)</strong></p>
              <p className="text-muted-foreground text-[10px]">Data dari parameter URL</p>
            </div>
          </div>

          <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
            <Button
              onClick={() => setConflictModalOpen(false)}
              className="w-full bg-primary hover:bg-primary text-primary-foreground font-bold text-xs"
            >
              Gunakan Versi Database Server (Rekomendasi)
            </Button>
            <Button
              variant="outline"
              onClick={() => setConflictModalOpen(false)}
              className="w-full border-border text-muted-foreground text-xs"
            >
              Gunakan Versi URL
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
