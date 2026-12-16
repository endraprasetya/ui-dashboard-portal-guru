import type { SiswaTunggakan } from '@/lib/keuangan-tipe'
import {
  registriStatisSiswaPindah,
  siswaDikecualikanTunggakanOperasionalKepsek,
  siswaPindahDariKeuangan,
  type RegistriSiswaPindah,
} from '@/lib/siswa-pindah-cocok'
import {
  jenisKegiatanCocokFilter,
  labelJenisKegiatanPengajuan,
  nisPengajuanSama,
  type PengajuanKeringanan,
} from '@/lib/pengajuan-keringanan'

/** Kegiatan follow-up yang memakai syarat pengambilan rapor ASAS (bukan total tunggakan mentah). */
export function followUpMemakaiSyaratPengambilanRaporAsas(kegiatan: string) {
  return jenisKegiatanCocokFilter(kegiatan, 'Pengambilan rapor ASAS')
}

function siswaSudahLunasSyaratPengambilanRapor(
  nis: string,
  peta?: ReadonlyMap<string, boolean> | null,
) {
  if (!peta || peta.size === 0) return false
  const digit = kunciNis(nis)
  if (peta.get(digit) === true) return true
  if (peta.get(String(nis || '').trim()) === true) return true
  return false
}

export const KEGIATAN_FOLLOW_UP_DEFAULT = 'Pengambilan rapor ASAS' as const

export type BarisFollowUpPengajuanKegiatan = {
  nis: string
  nama: string
  kelas: string
  tunggakan: number
  statusPengajuan: 'belum_mengajukan' | 'menunggu_persetujuan'
  namaWali: string
  noWa: string
}

export function kegiatanFollowUpEfektif(kegiatan: string) {
  const mentah = String(kegiatan || '').trim()
  return mentah && mentah !== 'semua' ? mentah : KEGIATAN_FOLLOW_UP_DEFAULT
}

function kunciNis(nis: string) {
  const digit = String(nis || '').replace(/\D/g, '')
  return digit || String(nis || '').trim()
}

function registriFollowUp(registri?: RegistriSiswaPindah | null) {
  return registri ?? registriStatisSiswaPindah()
}

function siswaBerTagihan(daftar: SiswaTunggakan[], registri?: RegistriSiswaPindah | null) {
  const reg = registriFollowUp(registri)
  return daftar.filter(
    (s) =>
      s.tunggakan > 0 &&
      s.status === 'Menunggak' &&
      !s.yatim &&
      !siswaDikecualikanTunggakanOperasionalKepsek(reg, s),
  )
}

function pengajuanBukanSiswaPindah(p: PengajuanKeringanan, registri: RegistriSiswaPindah) {
  return !siswaPindahDariKeuangan(registri, { nis: p.nis, nama: p.namaSiswa, kelas: p.kelas })
}

function indeksPengajuanPerNis(pengajuan: PengajuanKeringanan[]) {
  const peta = new Map<string, PengajuanKeringanan[]>()
  for (const baris of pengajuan) {
    const kunci = kunciNis(baris.nis)
    if (!kunci) continue
    const ada = peta.get(kunci) || []
    ada.push(baris)
    peta.set(kunci, ada)
  }
  return peta
}

function pengajuanUntukKegiatan(daftar: PengajuanKeringanan[], jenisFilter: string) {
  return daftar
    .filter((p) => jenisKegiatanCocokFilter(p.jenisKegiatan, jenisFilter))
    .sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada))
}

function punyaPengajuanAktif(daftar: PengajuanKeringanan[]) {
  return daftar.some(
    (p) => p.statusPersetujuan === 'menunggu_persetujuan' || p.statusPersetujuan === 'disetujui',
  )
}

function kontakWaliDariPengajuan(daftar: PengajuanKeringanan[]) {
  const menunggu = daftar.find((p) => p.statusPersetujuan === 'menunggu_persetujuan')
  if (menunggu) {
    return { nama: menunggu.namaWaliMurid.trim(), wa: menunggu.noWaAktif.trim() }
  }
  const riwayat = daftar.find((p) => p.namaWaliMurid.trim() || p.noWaAktif.trim())
  return { nama: riwayat?.namaWaliMurid.trim() || '', wa: riwayat?.noWaAktif.trim() || '' }
}

function barisDariSiswa(
  siswa: SiswaTunggakan,
  kategori: BarisFollowUpPengajuanKegiatan['statusPengajuan'],
  kontak: { nama: string; wa: string },
): BarisFollowUpPengajuanKegiatan {
  return {
    nis: String(siswa.nis || '').trim(),
    nama: siswa.nama,
    kelas: siswa.kelas,
    tunggakan: siswa.tunggakan,
    statusPengajuan: kategori,
    namaWali: kontak.nama,
    noWa: kontak.wa,
  }
}

export function susunFollowUpPengajuanKegiatan(input: {
  siswaMenunggak: SiswaTunggakan[]
  pengajuan: PengajuanKeringanan[]
  kelas: string
  kegiatan: string
  /** NIS → sudah memenuhi syarat pengambilan rapor ASAS (dari rekap rincian AMPSS). */
  lunasPengambilanRaporAsas?: ReadonlyMap<string, boolean> | null
  /** Registri pindah (opsional); fallback ke daftar statis di client. */
  registriSiswaPindah?: RegistriSiswaPindah | null
}) {
  const jenis = kegiatanFollowUpEfektif(input.kegiatan)
  const labelKegiatan = labelJenisKegiatanPengajuan(jenis) || jenis
  const pakaiSyaratRapor = followUpMemakaiSyaratPengambilanRaporAsas(jenis)
  const registri = registriFollowUp(input.registriSiswaPindah)
  const pengajuan = input.pengajuan.filter((p) => pengajuanBukanSiswaPindah(p, registri))
  let siswa = siswaBerTagihan(input.siswaMenunggak, registri)
  if (input.kelas !== 'semua') {
    const kelas = input.kelas.trim()
    siswa = siswa.filter((s) => s.kelas.trim() === kelas)
  }

  const peta = indeksPengajuanPerNis(pengajuan)
  const belumMengajukan: BarisFollowUpPengajuanKegiatan[] = []
  const menungguPersetujuan: BarisFollowUpPengajuanKegiatan[] = []

  for (const baris of siswa) {
    if (pakaiSyaratRapor && siswaSudahLunasSyaratPengambilanRapor(baris.nis, input.lunasPengambilanRaporAsas)) {
      continue
    }
    const kunci = kunciNis(baris.nis)
    const riwayat = (peta.get(kunci) || []).filter((p) => nisPengajuanSama(p.nis, baris.nis))
    const terkait = pengajuanUntukKegiatan(riwayat, jenis)
    const kontak = kontakWaliDariPengajuan(terkait.length > 0 ? terkait : riwayat)
    const menunggu = terkait.find((p) => p.statusPersetujuan === 'menunggu_persetujuan')
    if (menunggu) {
      menungguPersetujuan.push(barisDariSiswa(baris, 'menunggu_persetujuan', kontak))
      continue
    }
    if (!punyaPengajuanAktif(terkait)) {
      belumMengajukan.push(barisDariSiswa(baris, 'belum_mengajukan', kontak))
    }
  }

  const urut = (a: BarisFollowUpPengajuanKegiatan, b: BarisFollowUpPengajuanKegiatan) =>
    a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.nama.localeCompare(b.nama, 'id')

  belumMengajukan.sort(urut)
  menungguPersetujuan.sort(urut)

  return { belumMengajukan, menungguPersetujuan, labelKegiatan, jenis }
}

export function teksRingkasanFollowUp(
  labelKegiatan: string,
  belumMengajukan: BarisFollowUpPengajuanKegiatan[],
  menungguPersetujuan: BarisFollowUpPengajuanKegiatan[],
) {
  const baris = (daftar: BarisFollowUpPengajuanKegiatan[]) =>
    daftar.map((s) => `${s.nama} (NIS ${s.nis}, ${s.kelas}) — ${s.tunggakan.toLocaleString('id-ID')}`).join('\n')
  return [
    `Follow-up pengajuan: ${labelKegiatan}`,
    '',
    `Belum mengajukan (${belumMengajukan.length}):`,
    belumMengajukan.length ? baris(belumMengajukan) : '—',
    '',
    `Menunggu persetujuan (${menungguPersetujuan.length}):`,
    menungguPersetujuan.length ? baris(menungguPersetujuan) : '—',
  ].join('\n')
}

export function slugKegiatanUntukBerkasCetak(labelKegiatan: string) {
  const bersih = String(labelKegiatan || '')
    .replace(/^Mengikuti\s+/i, '')
    .trim()
  const rapor = /^Pengambilan\s+rapor\s+(.+)$/i.exec(bersih)
  if (rapor) {
    const kode = rapor[1].trim().replace(/\s+/g, '_').replace(/[^\w_]/gi, '')
    return `rapor_${kode}`
  }
  return bersih.replace(/\s+/g, '_').replace(/[^\w_]/gi, '') || 'kegiatan'
}

export function tanggalDdMmYyyyJakarta(tanggal = new Date()) {
  const teks = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(tanggal)
  const [hari, bulan, tahun] = teks.split('/')
  return `${hari}${bulan}${tahun}`
}

/** Nama default berkas PDF: `data_siswa_tunggakan_rapor_ASAS_ddmmyyyy`. */
export function namaBerkasCetakFollowUp(labelKegiatan: string, tanggal = new Date()) {
  const slug = slugKegiatanUntukBerkasCetak(labelKegiatan)
  return `data_siswa_tunggakan_${slug}_${tanggalDdMmYyyyJakarta(tanggal)}`
}

export function csvFollowUpPengajuan(
  belumMengajukan: BarisFollowUpPengajuanKegiatan[],
  menungguPersetujuan: BarisFollowUpPengajuanKegiatan[],
) {
  const header = 'Kategori,Nama Siswa,NIS,Kelas,Tunggakan,Status Pengajuan,Nama Wali,WhatsApp'
  const baris = (kategori: string, daftar: BarisFollowUpPengajuanKegiatan[]) =>
    daftar.map((s) => {
      const status = s.statusPengajuan === 'belum_mengajukan' ? 'Belum mengajukan' : 'Menunggu persetujuan'
      const sel = (v: string) => `"${String(v || '').replace(/"/g, '""')}"`
      return [
        sel(kategori),
        sel(s.nama),
        sel(s.nis),
        sel(s.kelas),
        sel(String(s.tunggakan)),
        sel(status),
        sel(s.namaWali),
        sel(s.noWa),
      ].join(',')
    })
  return [
    header,
    ...baris('Belum mengajukan', belumMengajukan),
    ...baris('Menunggu persetujuan', menungguPersetujuan),
  ].join('\n')
}