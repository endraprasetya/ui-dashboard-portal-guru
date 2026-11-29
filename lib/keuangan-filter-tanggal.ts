import { jenisItem } from '@/lib/ampss-urai'
import type { RekapKeuangan } from '@/lib/keuangan-tipe'
import { angkaIdentitas, kanonUnitKeuangan, muatTransaksiKas, STATUS_DISETUJUI, type TransaksiKas } from '@/lib/kasir'
import { kanonNamaUnit } from '@/lib/siswa'

function tanggalIso(teks?: string | null) {
  return String(teks || '').slice(0, 10)
}

function cocokUnitTransaksi(unitBaris: string | null | undefined, unitMentah: string) {
  if (!unitMentah || /^semua\s*unit$/i.test(unitMentah.trim())) return true
  const kunci = kanonNamaUnit(unitMentah) || kanonUnitKeuangan(unitMentah)
  if (!kunci) return true
  return kanonNamaUnit(unitBaris) === kunci
}

function cocokNis(a: string, b: string) {
  const da = angkaIdentitas(a)
  const db = angkaIdentitas(b)
  if (da.length < 3 || db.length < 3) return a === b
  return da === db || da.endsWith(db) || db.endsWith(da)
}

/**
 * Penerimaan dan siswa pelunasan hanya transaksi tepat pada `tanggal`.
 * Piutang, menunggak, lunas, dan rekapan harus sudah diposisikan as-of tanggal yang sama
 * (pembayaran setelah tanggal itu tidak ikut mengurangi saldo).
 */
export async function terapkanFilterTanggalRekap(rekap: RekapKeuangan, unitMentah?: string, tanggal?: string): Promise<RekapKeuangan> {
  const iso = tanggalIso(tanggal)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return rekap

  const unitTeks = String(unitMentah || '').trim()
  const unitKueri = unitTeks && !/^semua\s*unit$/i.test(unitTeks) ? kanonUnitKeuangan(unitTeks) || kanonNamaUnit(unitTeks) : undefined
  let transaksi: TransaksiKas[] = []
  try {
    transaksi = await muatTransaksiKas(STATUS_DISETUJUI, unitKueri || undefined)
  } catch {
    transaksi = []
  }
  const padaHari = transaksi.filter((item) => {
    const tgl = tanggalIso(item.tanggal || item.created_at || '')
    if (tgl !== iso) return false
    return cocokUnitTransaksi(item.unit, unitTeks || 'Semua Unit')
  })

  const penerimaan = padaHari.filter((item) => item.jenis_transaksi === 'Penerimaan')
  const perItem = new Map<string, number>()
  const nisUnik = new Set<string>()

  for (const item of penerimaan) {
    const kunci = angkaIdentitas(item.nis || '') || String(item.id_siswa || '').trim()
    if (kunci) nisUnik.add(kunci)
    if (item.nis) nisUnik.add(item.nis)
    const barisItem =
      Array.isArray(item.items) && item.items.length > 0
        ? item.items
        : [{ kode_akun: item.kode_akun, nominal: item.nominal, kode_tagihan: item.kode_tagihan, nama_tagihan: undefined, nama_akun: undefined }]
    for (const det of barisItem) {
      const kode = String(det.kode_tagihan || item.kode_tagihan || det.kode_akun || '').trim()
      const nama = String(det.nama_tagihan || det.nama_akun || jenisItem(kode, kode) || 'Penerimaan').trim()
      perItem.set(nama, (perItem.get(nama) || 0) + (Number(det.nominal) || 0))
    }
  }

  const penerimaanPerItem = [...perItem.entries()]
    .map(([nama, jumlah]) => ({ nama, jumlah }))
    .filter((item) => item.jumlah > 0)
    .sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama, 'id'))

  const nisPelunasanPadaTanggal = [...nisUnik].filter(Boolean)

  const [tahun, bulan, hari] = iso.split('-').map((nilai) => Number(nilai))
  const labelTanggal = new Date(tahun, bulan - 1, hari).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const catatanFilter = `Posisi per akhir ${labelTanggal}: penerimaan dan siswa pelunasan hanya tanggal ini. Dana belum masuk, siswa menunggak, siswa lunas, dan rekapan tagihan mengabaikan pembayaran setelah tanggal tersebut.`

  return {
    ...rekap,
    filterTanggal: iso,
    penerimaanHariIni: Math.max(0, penerimaan.reduce((jumlah, item) => jumlah + Math.max(0, item.nominal), 0)),
    penerimaanPerItem,
    siswaPelunasanPadaTanggal: nisPelunasanPadaTanggal.length,
    nisPelunasanPadaTanggal,
    catatan: [rekap.catatan, catatanFilter].filter(Boolean).join(' '),
  }
}

export function siswaLunasPadaFilter(data: RekapKeuangan, baris: { nis: string }) {
  if (!data.filterTanggal) return true
  const daftar = data.nisPelunasanPadaTanggal || []
  if (daftar.length === 0) return false
  return daftar.some((nis) => cocokNis(nis, baris.nis))
}