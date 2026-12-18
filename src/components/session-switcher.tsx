import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ChevronDown, History, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { browserSession, forgetSubmission, rememberSubmission, sessionList } from '@/lib/submission-session'
import { loadSessionSummaries } from '@/lib/session-summary'
import type { Summary } from '@/lib/session-summary'

interface Props {
  currentId?: string | null
  disabled?: boolean
  org?: string
}

const itemStyle = 'min-h-11 cursor-pointer focus:ring-2 focus:ring-inset focus:ring-primary'

export function SessionSwitcher({ currentId, disabled, org }: Props) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [sessions, setSessions] = useState<ReturnType<typeof sessionList>>([])
  const [summaries, setSummaries] = useState<Record<string, Summary>>({})
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    try {
      const list = sessionList(currentId)
      setSessions(list)
      void loadSessionSummaries(list, controller.signal, (id, row) => {
        setSummaries(prev => ({ ...prev, [id]: row }))
      })
    } catch {
      setError('Izinkan penyimpanan peramban untuk melihat sesi.')
    }
    return () => controller.abort()
  }, [open, currentId])

  function changeOpen(next: boolean) {
    setOpen(next)
    if (!next) {
      setSessions([])
      setSummaries({})
      setError('')
    }
  }

  function select(id: string, complete: boolean) {
    // A different tab may have removed this session while the menu was open.
    if (!browserSession(id).ownedId) {
      setError('Sesi ini tidak lagi tersimpan di peramban.')
      return
    }
    try {
      rememberSubmission(id)
    } catch {
      setError('Sesi aktif tidak dapat disimpan. Periksa izin peramban.')
      return
    }
    changeOpen(false)
    void navigate({ to: complete ? '/result' : '/test', search: { id } })
  }

  function remove(id: string) {
    try {
      forgetSubmission(id)
      setSessions(list => list.filter(item => item.id !== id))
    } catch {
      setError('Sesi tidak dapat dihapus dari daftar. Periksa izin peramban.')
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={changeOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={disabled} className="print:hidden h-11 gap-1.5 border-muted-foreground bg-card px-3 text-foreground">
          <History aria-hidden /> Sesi <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={12} aria-label="Sesi di peramban ini"
        className="print:hidden w-sm max-w-[calc(100vw-1.5rem)] border border-border bg-card p-2 text-foreground [--accent:var(--muted)] [--accent-foreground:var(--foreground)]">
        <DropdownMenuItem className={`${itemStyle} font-bold text-primary`}
          onSelect={() => void navigate({ to: '/', search: { org }, hash: 'mulai-tes' })}>
          <Plus aria-hidden /> Mulai tes baru
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Sesi di peramban ini</DropdownMenuLabel>
        {error && <p role="alert" className="px-3 py-2 text-sm text-danger">{error}</p>}
        {!sessions.length && !error && <p className="px-3 py-2 text-sm">Belum ada sesi tersimpan.</p>}
        {sessions.map(({ id, active }) => {
          const row = summaries[id]
          const shortId = id.slice(-6)
          if (row?.state === 'missing') {
            return (
              <DropdownMenuItem key={id} className={itemStyle} onSelect={event => {
                event.preventDefault()
                remove(id)
              }}>
                <Trash2 aria-hidden />
                <span>
                  <span className="block text-xs text-muted-foreground">ID {shortId} · Sesi tidak ditemukan</span>
                  <strong>Hapus dari daftar</strong>
                  <span className="block text-xs text-muted-foreground">Hanya di peramban ini. Data server tetap tersimpan.</span>
                </span>
              </DropdownMenuItem>
            )
          }
          if (row?.state !== 'ready') {
            return (
              <p key={id} role="status" className="px-3 py-3 text-sm text-muted-foreground">
                ID {shortId} · {row ? 'Gagal dimuat. Buka ulang menu untuk mencoba lagi.' : 'Memuat…'}
              </p>
            )
          }
          return (
            <DropdownMenuItem key={id} className={`${itemStyle} ${active ? 'bg-muted' : ''}`}
              aria-current={active || undefined} textValue={row.name}
              onSelect={event => {
                event.preventDefault()
                select(id, row.complete)
              }}>
              <span className="min-w-0 flex-1 wrap-anywhere">
                <strong className="block">{row.name}</strong>
                <span className="block text-xs text-muted-foreground">
                  {row.version} · {row.complete ? 'Selesai' : 'Belum selesai'} · ID {shortId}
                </span>
                {row.org && <span className="block text-xs text-muted-foreground">{row.org}</span>}
              </span>
              {active && <span className="text-xs font-bold text-primary">Aktif</span>}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
