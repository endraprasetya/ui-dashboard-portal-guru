import {
  KODE_AKUN_KAS,
  kanonUnitKeuangan,
  muatDaftarAkun,
  muatTransaksiKas,
  STATUS_DISETUJUI,
  type BarisAkun,
  type TransaksiKas,
} from '@/lib/kasir'
import { supabase } from '@/lib/supabase'

export type PosLaporan = {
  kode_akun: string
  nama_akun: string
  masuk: number
  keluar: number
  realisasi: number
  anggaran: number
}

export type ArusKas = {
  unit: string
  periode: string
  kas: { kode: string; nama: string; masuk: number; keluar: number; neto: number }[]
  totalMasuk: number
  totalKeluar: number
  neto: number
}

export type RealisasiAnggaran = {
  unit: string
  periode: string
  pendapatan: PosLaporan[]
  belanja: PosLaporan[]
  totalPendapatan: number
  totalBelanja: number
  totalAnggaranPendapatan: number
  totalAnggaranBelanja: number
}

export type NeracaKas = {
  unit: string
  periode: string
  aset: { kode: string; nama: string; saldo: number }[]
  totalAset: number
}

export type BarisBukuKas = {
  tanggal: string
  uraian: string
  kode_akun: string
  kas_masuk: number
  kas_keluar: number
  saldo: number
}

export type BukuKasUmum = {
  unit: string
  periode: string
  saldoAwal: number
  baris: BarisBukuKas[]
  saldoAkhir: number
}

function namaBulan(periode: string) {
  if (!/^\d{4}-\d{2}$/.test(periode)) return periode
  const [tahun, bulan] = periode.split('-')
  const label = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
  return `${label[Number(bulan) - 1] || bulan} ${tahun}`
}

function dalamPeriode(tanggal: string, periode: string) {
  if (!periode) return true
  const nilai = String(tanggal || '').slice(0, 10)
  return nilai.startsWith(periode)
}

function kelompokAkun(kode: string, kategori?: string) {
  const akun = String(kode || '').trim()
  if (KODE_AKUN_KAS.includes(akun as (typeof KODE_AKUN_KAS)[number]) || akun.startsWith('3')) return 'kas'
  if (kategori === 'Penerimaan' || akun.startsWith('1') || akun.startsWith('4')) return 'pendapatan'
  if (kategori === 'Pengeluaran' || akun.startsWith('2') || akun.startsWith('5')) return 'belanja'
  return 'lain'
}

async function muatAnggaran(unit: string, tahun: string) {
  const peta = new Map<string, number>()
  const { data, error } = await supabase
    .from('tabel_anggaran')
    .select('kode_akun,nominal,unit,tahun')
    .limit(1000)
  if (error) return peta
  for (const baris of data || []) {
    const row = baris as { kode_akun?: string; nominal?: number; unit?: string; tahun?: string }
    if (unit && kanonUnitKeuangan(row.unit) !== unit) continue
    if (tahun && row.tahun && String(row.tahun) !== tahun) continue
    peta.set(String(row.kode_akun || ''), Number(row.nominal) || 0)
  }
  return peta
}

function tanggalTransaksi(item: TransaksiKas) {
  const tanggal = String(item.tanggal || '').slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return tanggal
  const dibuat = String(item.created_at || '').slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(dibuat) ? dibuat : ''
}

function uraianTransaksi(item: TransaksiKas) {
  const uraian = String(item.uraian || '').trim()
  if (uraian && uraian !== '-') return uraian
  if (item.nama_siswa) return `${item.jenis_transaksi} ananda ${item.nama_siswa}`
  return item.nomor_bukti || item.jenis_transaksi
}

/** Buku kas umum: mutasi kas masuk/keluar per kode pos, dengan saldo berjalan. */
export function susunBukuKas(transaksi: TransaksiKas[], periode: string, unit: string): BukuKasUmum {
  const urut = [...transaksi].sort((a, b) => {
    const tanggal = (tanggalTransaksi(a) || '9999-99-99').localeCompare(tanggalTransaksi(b) || '9999-99-99')
    if (tanggal !== 0) return tanggal
    return String(a.nomor_bukti || '').localeCompare(String(b.nomor_bukti || ''))
  })
  let saldo = 0
  const semua: BarisBukuKas[] = []
  for (const bukti of urut) {
    const sumber = bukti.items.length > 0 ? bukti.items : [{ kode_akun: bukti.kode_akun, nominal: bukti.nominal }]
    const tanggal = tanggalTransaksi(bukti)
    for (const item of sumber) {
      const kode = String(item.kode_akun || bukti.kode_akun || '').trim()
      const nominal = Number(item.nominal) || 0
      if (!kode || nominal <= 0) continue
      const masuk = bukti.jenis_transaksi === 'Penerimaan' ? nominal : 0
      const keluar = bukti.jenis_transaksi === 'Pengeluaran' ? nominal : 0
      saldo += masuk - keluar
      semua.push({
        tanggal,
        uraian: uraianTransaksi(bukti),
        kode_akun: kode,
        kas_masuk: masuk,
        kas_keluar: keluar,
        saldo,
      })
    }
  }
  const awalPeriode = periode ? `${periode}-01` : ''
  const sebelum = awalPeriode ? semua.filter((baris) => baris.tanggal && baris.tanggal < awalPeriode) : []
  const tampil = semua.filter((baris) => {
    if (!periode) return true
    if (!baris.tanggal) return true
    return baris.tanggal.startsWith(periode)
  })
  const saldoAwal = sebelum.length > 0 ? sebelum[sebelum.length - 1].saldo : 0
  let berjalan = saldoAwal
  const baris = tampil.map((item) => {
    berjalan += item.kas_masuk - item.kas_keluar
    return { ...item, saldo: berjalan }
  })
  return {
    unit,
    periode: namaBulan(periode) || 'Semua periode',
    saldoAwal,
    baris,
    saldoAkhir: berjalan,
  }
}

function labelUnitLaporan(unitMentah?: string, unitKanon?: string) {
  if (unitKanon) return unitKanon
  if (/^\s*semua\s*unit\s*$/i.test(String(unitMentah || '').trim())) return 'Semua Unit'
  const mentah = String(unitMentah || '').trim()
  return mentah || 'Semua Unit'
}

export async function susunLaporanKeuangan(unitMentah?: string, periode = '') {
  const unit = kanonUnitKeuangan(unitMentah)
  const labelUnit = labelUnitLaporan(unitMentah, unit)
  const [transaksi, akun, anggaran] = await Promise.all([
    muatTransaksiKas(STATUS_DISETUJUI, unit || undefined),
    muatDaftarAkun().catch(() => [] as BarisAkun[]),
    muatAnggaran(unit, periode.slice(0, 4)),
  ])
  const aktif = periode
    ? transaksi.filter((item) => dalamPeriode(item.tanggal, periode) || dalamPeriode(item.created_at || '', periode))
    : transaksi
  const namaAkun = (kode: string) => akun.find((item) => item.kode_akun === kode)?.nama_akun || kode
  const kategoriAkun = (kode: string) => akun.find((item) => item.kode_akun === kode)?.kategori

  const kas = KODE_AKUN_KAS.map((kode) => {
    const masuk = aktif
      .filter((item) => item.jenis_transaksi === 'Penerimaan' && item.akun_kas_bank === kode)
      .reduce((jumlah, item) => jumlah + item.nominal, 0)
    const keluar = aktif
      .filter((item) => item.jenis_transaksi === 'Pengeluaran' && item.akun_kas_bank === kode)
      .reduce((jumlah, item) => jumlah + item.nominal, 0)
    return { kode, nama: namaAkun(kode), masuk, keluar, neto: masuk - keluar }
  })

  const pos = new Map<string, PosLaporan>()
  const tambah = (kode: string, jenis: 'masuk' | 'keluar', nominal: number) => {
    const ada = pos.get(kode) || {
      kode_akun: kode,
      nama_akun: namaAkun(kode),
      masuk: 0,
      keluar: 0,
      realisasi: 0,
      anggaran: anggaran.get(kode) || 0,
    }
    if (jenis === 'masuk') ada.masuk += nominal
    else ada.keluar += nominal
    ada.realisasi = ada.masuk + ada.keluar
    pos.set(kode, ada)
  }
  for (const bukti of aktif) {
    const sumber = bukti.items.length ? bukti.items : [{ kode_akun: bukti.kode_akun, nominal: bukti.nominal }]
    for (const item of sumber) {
      const kode = String(item.kode_akun || '').trim()
      const nominal = Number(item.nominal) || 0
      if (!kode || nominal <= 0) continue
      if (bukti.jenis_transaksi === 'Penerimaan') tambah(kode, 'masuk', nominal)
      else tambah(kode, 'keluar', nominal)
    }
  }

  const semua = [...pos.values()]
  const pendapatan = semua.filter((item) => kelompokAkun(item.kode_akun, kategoriAkun(item.kode_akun)) === 'pendapatan')
  const belanja = semua.filter((item) => kelompokAkun(item.kode_akun, kategoriAkun(item.kode_akun)) === 'belanja')
  const labelPeriode = namaBulan(periode) || 'Semua periode'

  const arus: ArusKas = {
    unit: labelUnit,
    periode: labelPeriode,
    kas,
    totalMasuk: kas.reduce((jumlah, item) => jumlah + item.masuk, 0),
    totalKeluar: kas.reduce((jumlah, item) => jumlah + item.keluar, 0),
    neto: kas.reduce((jumlah, item) => jumlah + item.neto, 0),
  }
  const realisasi: RealisasiAnggaran = {
    unit: labelUnit,
    periode: labelPeriode,
    pendapatan,
    belanja,
    totalPendapatan: pendapatan.reduce((jumlah, item) => jumlah + item.masuk, 0),
    totalBelanja: belanja.reduce((jumlah, item) => jumlah + item.keluar, 0),
    totalAnggaranPendapatan: pendapatan.reduce((jumlah, item) => jumlah + item.anggaran, 0),
    totalAnggaranBelanja: belanja.reduce((jumlah, item) => jumlah + item.anggaran, 0),
  }
  const neraca: NeracaKas = {
    unit: labelUnit,
    periode: labelPeriode,
    aset: kas.map((item) => ({ kode: item.kode, nama: item.nama, saldo: item.neto })),
    totalAset: kas.reduce((jumlah, item) => jumlah + item.neto, 0),
  }
  const bukuKas = susunBukuKas(transaksi, periode, labelUnit)
  return { arus, realisasi, neraca, bukuKas, transaksi: aktif as TransaksiKas[] }
}
