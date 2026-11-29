export const PILIHAN_UNIT_KEUANGAN = ['Semua Unit', 'Kartasura', 'Nogosari', 'Cepogo'] as const

export function TombolFilterUnitKeuangan({
  nilai,
  onPilih,
  labelAria = 'Filter unit',
}: {
  nilai: string
  onPilih: (berikutnya: string) => void
  labelAria?: string
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={labelAria}>
      {PILIHAN_UNIT_KEUANGAN.map((item) => {
        const aktif = nilai === item
        return (
          <button
            key={item}
            type="button"
            aria-pressed={aktif}
            onClick={() => onPilih(item)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              aktif ? 'bg-[#143d32] text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {item}
          </button>
        )
      })}
    </div>
  )
}