interface ParticipantProps {
  name: string
  age?: number
  org?: string
  child: boolean
  tier: string
  testDate?: string
}

export function ParticipantCard({ name, age, org, child, tier, testDate }: ParticipantProps) {
  const fields = [
    ['Nama', name],
    ['Umur', age == null ? undefined : `${age} tahun`],
    ['Lembaga', org || 'Tanpa lembaga'],
    ['Versi', child ? 'Anak' : 'Dewasa'],
    ['Tier tercapai', `Tier ${tier}`],
    ['Tanggal tes', testDate],
  ]
  return (
    <section aria-labelledby="participant-title" className="rounded-2xl border border-border bg-card p-6 text-card-foreground print:break-inside-avoid">
      <h2 id="participant-title" className="text-lg font-bold">Data Peserta</h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-3 print:grid-cols-3 print:gap-2">
        {fields.map(([label, value]) => value && (
          <div key={label}>
            <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-sm font-bold wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
