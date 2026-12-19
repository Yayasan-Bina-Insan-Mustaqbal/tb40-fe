import { bands } from '@/lib/score-scale'

export function ScoreLegend({ ranked = false, structure = false }) {
  return (
    <div className="space-y-2 text-xs text-foreground" role="group" aria-label="Legenda warna">
      {structure && (
        <p>
          <strong>{ranked ? 'Rangking' : 'Alami'}</strong>
          {ranked
            ? ' menunjukkan posisi dalam tiap kelompok, dari 0% (teratas) hingga 100% (terakhir).'
            : ' menunjukkan skor setiap bakat, tanpa membandingkannya dengan bakat lain.'}
        </p>
      )}
      <ul className="flex flex-wrap gap-x-4 gap-y-2 print:gap-x-3">
        {bands.map(b => (
          <li key={b.label} className="flex items-center gap-1.5">
            <span aria-hidden className="score-color size-4 rounded-sm border border-foreground" style={{ backgroundColor: b.color }} />
            <span><strong className="block">{b.label}</strong>{ranked ? b.rankRange : b.scoreRange}</span>
          </li>
        ))}
      </ul>
      {structure && (
        <p className="text-muted-foreground">
          Kotak kosong bergaris utuh tidak digunakan. Garis putus-putus berarti skor belum tersedia.
        </p>
      )}
    </div>
  )
}
