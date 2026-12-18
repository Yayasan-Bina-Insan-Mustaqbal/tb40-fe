import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

// Commit print-only content before the browser takes its snapshot, including Ctrl+P.
export function useReportPrint() {
  const preview = useRef(false)
  const [snapshot, setSnapshot] = useState<{ date: string; preview: boolean } | null>(null)
  useEffect(() => {
    const before = () => flushSync(() => setSnapshot({
      date: new Date().toLocaleDateString('id-ID', { dateStyle: 'long' }),
      preview: preview.current,
    }))
    const after = () => {
      preview.current = false
      setSnapshot(null)
    }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])
  function printPreview() {
    preview.current = true
    window.print()
  }
  return { snapshot, printPreview }
}

interface PrintHeaderProps {
  name: string
  org?: string
  date: string
  tier?: string | number
  child: boolean
}

export function PrintHeader({ name, org, date, tier, child }: PrintHeaderProps) {
  return (
    <header className="hidden print:block border-b-2 pb-4 mb-5">
      <div className="flex justify-between gap-4 text-sm font-semibold">
        <span>Laporan Hasil Bakat TB40</span>
        <span>Dicetak {date}</span>
      </div>
      <h1 className="text-2xl font-extrabold mt-2">{name}</h1>
      {org && <p className="font-semibold">{org}</p>}
      <p className="text-sm mt-1">
        Versi {child ? 'Anak' : 'Dewasa'}{tier && ` · Tier ${String(tier).replace(/^tier_/, '')}`}
      </p>
    </header>
  )
}

export function PrintFooter() {
  return (
    <footer className="hidden print:block border-t pt-2 mt-5 text-xs">
      TB40 · Tafsir Bakat 40
    </footer>
  )
}
