import { AsyncLocalStorage } from 'node:async_hooks'
import {
  jumlahkanPos,
  labelPeriodeBerjalan,
  labelTapel,
  jenisItem,
  namaItem,
  rincianDariTagihan,
  ID_SEKOLAH_AMPSS_UNIT,
  SEKOLAH_AMPSS,
  gabungTagihanPsb,
  saringPsbSekolah,
  saringRincianPortalWali,
  saringTagihanAktif,
  susunRekapanTagihan,
  uraiBelumTerbayar,
  uraiDirektoriSiswa,
  uraiPenerimaan,
  uraiPsb,
  uraiRombel,
  type BarisTagihan,
} from './ampss-urai'
import type { DetailTunggakan, PosUang, RekapKeuangan, RekapKelas, RincianTagihan, SiswaTunggakan } from './keuangan-tipe'
import { overlayDaftarTunggakan, overlayDetailTunggakan, overlayRekapKeuangan, terapkanPembayaranKeDetail } from './kasir-tagihan'
import { muatPembayaranKasTerverifikasi } from './kasir'
import {
  muatRegistriSiswaPindah,
  registriStatisSiswaPindah,
  siswaPindahDariKeuangan,
  type RegistriSiswaPindah,
} from '@/lib/siswa-pindah'
import { BATAS_BULAN_SYARAT_ASAS, evaluasiSyaratAsas, LABEL_BATAS_SYARAT_ASAS, type RekapSyaratAsas } from './syarat-asas'
import {
  BATAS_BULAN_SPP_PENGAMBILAN_RAPOR,
  evaluasiSyaratPengambilanRaporAsas,
  JUDUL_PERIODE_PENGAMBILAN_RAPOR,
  LABEL_BATAS_KATERING_PENGAMBILAN_RAPOR,
  LABEL_BATAS_SPP_PENGAMBILAN_RAPOR,
  type RekapPengambilanRaporAsas,
} from './syarat-pengambilan-rapor-asas'
import { kanonNamaUnit } from './siswa'
import { muatKunciYatim, nisTermasukYatim } from './yatim'

const UMUR_CACHE_MS = 5 * 60 * 1000
const BATAS_MS = 45_000

const PESAN_AMPSS_NONAKTIF =
  'Data pembayaran dan Tagihan siswa dalam perbaikan. Mohon maaf atas ketidaknyamanan ini. Jazaakumullohu khoiron katsiron.'

/** Nonaktifkan sementara dengan `AMPSS_NONAKTIF=1` di server. */
function ampssNonaktif(): boolean {
  const nilai = (process.env.AMPSS_NONAKTIF ?? '0').trim().toLowerCase()
  return nilai !== '0' && nilai !== 'false' && nilai !== 'off' && nilai !== 'no'
}

/** Konteks permintaan dashboard KS / bendahara — tetap live meski kill switch global aktif. */
const konteksAmpssKepsek = new AsyncLocalStorage<{ paksaAktif?: boolean }>()

function ampssDiblokir(): boolean {
  if (konteksAmpssKepsek.getStore()?.paksaAktif) return false
  return ampssNonaktif()
}

/** Jalankan scraping AMPSS untuk modul keuangan kepala sekolah & bendahara. */
export function denganAmpssKepsekAktif<T>(kerja: () => Promise<T>): Promise<T> {
  return konteksAmpssKepsek.run({ paksaAktif: true }, kerja)
}

type Sesi = Map<string, string>

let sesi: Sesi | null = null
let antrianMasuk: Promise<Sesi> | null = null

type SimpananRekap = { at: number; data: RekapKeuangan; rincian: Map<string, RincianTagihan[]> }
const simpanan = new Map<string, SimpananRekap>()
const tugas = new Map<string, Promise<RekapKeuangan>>()

function wajibEnv(nama: string): string {
  const nilai = process.env[nama]?.trim()
  if (!nilai) throw new Error(`Pengaturan server ${nama} belum diisi.`)
  return nilai
}

function dasarUrl(): string {
  return (process.env.AMPSS_BASE_URL || 'https://ampss.net').replace(/\/$/, '')
}

function sekolahAktif(): { id: string; nama: string } {
  const id = (process.env.AMPSS_SCHOOL_ID || '23').trim()
  const nama = SEKOLAH_AMPSS[id]
  if (!nama) throw new Error('Kode sekolah AMPSS tidak dikenali.')
  return { id, nama }
}

function sekolahDariUnit(unit: string | undefined): { id: string; nama: string } | null {
  if (unit == null) return sekolahAktif()
  const kunci = kanonNamaUnit(unit)
  if (!kunci) return null
  const id = ID_SEKOLAH_AMPSS_UNIT[kunci]
  const nama = id ? SEKOLAH_AMPSS[id] : ''
  if (!id || !nama) return null
  return { id, nama }
}

const UA_PERAMBAN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

function headerCookie(peta: Sesi): string {
  return [...peta.entries()].map(([kunci, nilai]) => `${kunci}=${nilai}`).join('; ')
}

function daftarSetCookie(respon: Response): string[] {
  if (typeof respon.headers.getSetCookie === 'function') {
    const daftar = respon.headers.getSetCookie()
    if (daftar.length > 0) return daftar
  }
  const headers = respon.headers as Headers & { getAll?: (nama: string) => string[]; raw?: () => Record<string, string[]> }
  const getAll = headers.getAll?.('set-cookie')
  if (getAll?.length) return getAll
  const mentah = headers.raw?.()['set-cookie']
  if (mentah?.length) return mentah
  const satu = respon.headers.get('set-cookie')
  if (!satu) return []
  return satu.split(/,(?=\s*[A-Za-z0-9_-]+=)/)
}

function cookieKedaluwarsa(mentah: string) {
  const rendah = mentah.toLowerCase()
  if (/\bmax-age=\s*0\b/.test(rendah)) return true
  const kedaluwarsa = mentah.match(/expires=([^;]+)/i)?.[1]
  if (kedaluwarsa) {
    const waktu = Date.parse(kedaluwarsa)
    if (Number.isFinite(waktu) && waktu <= Date.now()) return true
  }
  return false
}

function simpanCookie(respon: Response, peta: Sesi) {
  for (const mentah of daftarSetCookie(respon)) {
    const pasangan = mentah.split(';')[0]
    const batas = pasangan.indexOf('=')
    if (batas <= 0) continue
    const kunci = pasangan.slice(0, batas).trim()
    const nilai = pasangan.slice(batas + 1).trim()
    if (!kunci) continue
    if (!nilai || cookieKedaluwarsa(mentah)) {
      peta.delete(kunci)
      continue
    }
    peta.set(kunci, nilai)
  }
}

function tokenXsrf(peta: Sesi) {
  const mentah = peta.get('XSRF-TOKEN')
  if (!mentah) return ''
  try {
    return decodeURIComponent(mentah)
  } catch {
    return mentah
  }
}

function urlPenuh(jalur: string) {
  if (/^https?:\/\//i.test(jalur)) return jalur
  return `${dasarUrl()}${jalur.startsWith('/') ? jalur : `/${jalur}`}`
}

function jalurDariUrl(url: string) {
  try {
    return new URL(url, dasarUrl()).pathname.toLowerCase()
  } catch {
    return url.toLowerCase()
  }
}

function adalahRedirectMasuk(tujuan: string) {
  const jalur = jalurDariUrl(tujuan)
  return jalur === '/login' || jalur.startsWith('/login/') || jalur === '/filter'
}

function halamanLogin(html: string) {
  return html.includes('name="username"') && (html.includes('Masukkan username') || html.includes('name="password"'))
}

function adalahAlihan(status: number) {
  return status === 301 || status === 302 || status === 303 || status === 307 || status === 308
}

async function minta(url: string, init: RequestInit & { sesi?: Sesi; referer?: string } = {}): Promise<Response> {
  if (ampssDiblokir()) throw new Error(PESAN_AMPSS_NONAKTIF)
  const { sesi: peta, referer, headers: headersAwal, signal, ...sisa } = init
  const headers = new Headers(headersAwal)
  headers.set('User-Agent', UA_PERAMBAN)
  headers.set('Accept', 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8')
  headers.set('Accept-Language', 'id-ID,id;q=0.9,en;q=0.8')
  headers.set('Origin', dasarUrl())
  if (referer) headers.set('Referer', referer)
  if (peta && peta.size > 0) headers.set('Cookie', headerCookie(peta))
  const xsrf = peta ? tokenXsrf(peta) : ''
  if (xsrf) headers.set('X-XSRF-TOKEN', xsrf)
  return fetch(url, {
    ...sisa,
    headers,
    redirect: sisa.redirect ?? 'manual',
    cache: 'no-store',
    signal: signal ?? AbortSignal.timeout(BATAS_MS),
  })
}

async function ikutiRedirect(respon: Response, peta: Sesi, referer: string, hop = 0): Promise<Response> {
  simpanCookie(respon, peta)
  if (!adalahAlihan(respon.status)) return respon
  const tujuan = respon.headers.get('location')
  if (!tujuan) return respon
  const jalur = jalurDariUrl(tujuan)
  if (jalur === '/login' || jalur.startsWith('/login/')) return respon
  if (hop >= 8) throw new Error('AMPSS mengalihkan permintaan terlalu banyak.')
  const url = urlPenuh(tujuan)
  const berikutnya = await minta(url, { redirect: 'manual', sesi: peta, referer })
  const tujuanBerikut = berikutnya.headers.get('location') || ''
  if (adalahAlihan(berikutnya.status) && jalurDariUrl(tujuanBerikut) === jalur) {
    simpanCookie(berikutnya, peta)
    return berikutnya
  }
  return ikutiRedirect(berikutnya, peta, url, hop + 1)
}

async function masukAdmin(): Promise<Sesi> {
  const dasar = dasarUrl()
  const peta: Sesi = new Map()
  const halaman = await ikutiRedirect(await minta(`${dasar}/login`, { redirect: 'manual', sesi: peta, referer: `${dasar}/login` }), peta, `${dasar}/login`)
  const html = await halaman.text()
  const token = html.match(/name="_token"\s+value="([^"]+)"/)?.[1]
  if (!token) throw new Error('Halaman masuk AMPSS tidak menyediakan token keamanan.')

  const badan = new URLSearchParams({
    _token: token,
    username: wajibEnv('AMPSS_USERNAME'),
    password: wajibEnv('AMPSS_PASSWORD'),
    remember: '1',
  })
  const masuk = await minta(`${dasar}/login`, {
    method: 'POST',
    redirect: 'manual',
    sesi: peta,
    referer: `${dasar}/login`,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: badan,
  })
  simpanCookie(masuk, peta)
  const tujuan = masuk.headers.get('location') || ''
  if (adalahAlihan(masuk.status)) {
    if (jalurDariUrl(tujuan) === '/login' || jalurDariUrl(tujuan).startsWith('/login/')) {
      throw new Error('Login admin AMPSS ditolak.')
    }
    const setelah = await ikutiRedirect(masuk, peta, `${dasar}/login`)
    const htmlSetelah = await setelah.text()
    if (halamanLogin(htmlSetelah) || adalahAlihan(setelah.status)) throw new Error('Login admin AMPSS ditolak.')
  } else if (masuk.status >= 200 && masuk.status < 300) {
    if (halamanLogin(await masuk.text())) throw new Error('Login admin AMPSS ditolak.')
  } else {
    throw new Error(`Login admin AMPSS ditolak (${masuk.status}).`)
  }
  if (!peta.has('laravel_session')) throw new Error('Sesi admin AMPSS tidak terbentuk.')
  return peta
}

async function pastikanSesi(): Promise<Sesi> {
  if (sesi) return sesi
  if (!antrianMasuk) {
    antrianMasuk = masukAdmin()
      .then((peta) => {
        sesi = peta
        return peta
      })
      .finally(() => {
        antrianMasuk = null
      })
  }
  return antrianMasuk
}

async function ambilHtml(jalur: string, percobaan = 0): Promise<string> {
  const peta = await pastikanSesi()
  const url = urlPenuh(jalur)
  const respon = await minta(url, { redirect: 'manual', sesi: peta, referer: `${dasarUrl()}/filter` })
  const tujuan = respon.headers.get('location') || ''
  if (adalahAlihan(respon.status) && adalahRedirectMasuk(tujuan) && percobaan < 1) {
    sesi = null
    return ambilHtml(jalur, percobaan + 1)
  }
  const akhir = await ikutiRedirect(respon, peta, url)
  const tujuanAkhir = akhir.headers.get('location') || ''
  if (!akhir.ok) {
    if (adalahRedirectMasuk(tujuanAkhir) && percobaan < 1) {
      sesi = null
      return ambilHtml(jalur, percobaan + 1)
    }
    throw new Error(`AMPSS menolak permintaan (${akhir.status}${tujuanAkhir ? ` → ${jalurDariUrl(tujuanAkhir)}` : ''}).`)
  }
  const html = await akhir.text()
  if (halamanLogin(html) && percobaan < 1) {
    sesi = null
    return ambilHtml(jalur, percobaan + 1)
  }
  if (halamanLogin(html)) throw new Error('Sesi admin AMPSS kedaluwarsa.')
  return html
}

function susunSiswa(
  rombel: { nis: string; nama: string; kelas: string }[],
  direktori: Map<string, { nama: string; kelas: string }>,
  tagihan: BarisTagihan[],
): { siswa: SiswaTunggakan[]; rincian: Map<string, RincianTagihan[]> } {
  const aktif = new Map(rombel.map((baris) => [baris.nis, baris]))
  const perNis = new Map<string, RincianTagihan[]>()
  for (const baris of tagihan) {
    const daftar = perNis.get(baris.nis) || []
    daftar.push(rincianDariTagihan(baris))
    perNis.set(baris.nis, daftar)
  }

  const siswa: SiswaTunggakan[] = []
  for (const nis of new Set([...aktif.keys(), ...perNis.keys()])) {
    const rombelSiswa = aktif.get(nis)
    const arsip = direktori.get(nis)
    const detail = (perNis.get(nis) || []).sort((a, b) => b.tapel.localeCompare(a.tapel) || a.item.localeCompare(b.item, 'id'))
    const tunggakan = detail.reduce((jumlah, item) => jumlah + item.jumlah, 0)
    perNis.set(nis, detail)
    siswa.push({
      nis,
      nama: rombelSiswa?.nama || arsip?.nama || `NIS ${nis}`,
      kelas: rombelSiswa?.kelas || arsip?.kelas || '—',
      tunggakan,
      status: tunggakan > 0 ? 'Menunggak' : 'Lunas',
      aktif: Boolean(rombelSiswa),
      jumlahTagihan: detail.length,
    })
  }

  siswa.sort((a, b) => b.tunggakan - a.tunggakan || a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.nama.localeCompare(b.nama, 'id'))
  return { siswa, rincian: perNis }
}

function rekapKelas(siswa: SiswaTunggakan[]): RekapKelas[] {
  const peta = new Map<string, RekapKelas>()
  for (const baris of siswa) {
    if (!baris.aktif) continue
    const kini = peta.get(baris.kelas) || { kelas: baris.kelas, siswa: 0, menunggak: 0, lunas: 0, piutang: 0 }
    kini.siswa += 1
    kini.piutang += baris.tunggakan
    if (baris.status === 'Menunggak') kini.menunggak += 1
    else kini.lunas += 1
    peta.set(baris.kelas, kini)
  }
  return [...peta.values()].sort((a, b) => b.piutang - a.piutang || a.kelas.localeCompare(b.kelas, 'id', { numeric: true }))
}

/** Keluarkan siswa pindah dari rekap tunggakan sebelum ringkasan, tabel, export, dan follow-up. */
function terapkanPengecualianPindahPadaRekap(rekap: RekapKeuangan, registri: RegistriSiswaPindah): RekapKeuangan {
  const siswa = rekap.siswa.filter((baris) => !siswaPindahDariKeuangan(registri, baris))
  if (siswa.length === rekap.siswa.length) return rekap
  const nisKecuali = new Set(
    rekap.siswa.filter((baris) => siswaPindahDariKeuangan(registri, baris)).map((baris) => baris.nis),
  )
  return hitungUlangRekapSetelahSaringSiswa(rekap, siswa, nisKecuali)
}

function terapkanPengecualianPindahPadaRekapGabungan(
  rekap: RekapKeuangan,
  registriPerUnit: Map<string, RegistriSiswaPindah>,
): RekapKeuangan {
  const nisKecuali = new Set<string>()
  const siswa = rekap.siswa.filter((baris) => {
    const unit = String(baris.unit || '').trim()
    const registri = registriPerUnit.get(unit) || registriStatisSiswaPindah()
    const pindah = siswaPindahDariKeuangan(registri, baris)
    if (pindah) nisKecuali.add(baris.nis)
    return !pindah
  })
  if (siswa.length === rekap.siswa.length) return rekap
  return hitungUlangRekapSetelahSaringSiswa(rekap, siswa, nisKecuali)
}

function hitungUlangRekapSetelahSaringSiswa(rekap: RekapKeuangan, siswa: SiswaTunggakan[], nisKecuali: Set<string>): RekapKeuangan {
  const siswaAktif = siswa.filter((baris) => baris.aktif)
  const menunggak = siswa.filter((baris) => baris.status === 'Menunggak')
  let subsidiYatim = rekap.subsidiYatim
  if (subsidiYatim) {
    const baris = subsidiYatim.baris.filter((b) => !nisKecuali.has(b.nis))
    subsidiYatim = {
      baris,
      siswa: baris.length,
      nominal: baris.reduce((jumlah, b) => jumlah + b.nominal, 0),
    }
  }
  return {
    ...rekap,
    siswa,
    piutang: menunggak.reduce((jumlah, baris) => jumlah + baris.tunggakan, 0),
    siswaAktif: siswaAktif.length,
    siswaLunas: siswaAktif.filter((baris) => baris.status === 'Lunas').length,
    siswaMenunggak: menunggak.length,
    diLuarRombel: menunggak.filter((baris) => !baris.aktif).length,
    perKelas: rekapKelas(siswa),
    rekapan: rekap.rekapan.filter((baris) => !nisKecuali.has(baris.nis)),
    subsidiYatim,
  }
}

function rekapKosong(nama: string, catatan: string): RekapKeuangan {
  return {
    sekolah: nama,
    sekolahId: '',
    tapel: (process.env.AMPSS_TAPEL || '').trim(),
    diambilPada: new Date().toISOString(),
    piutang: 0,
    penerimaanHariIni: 0,
    siswaAktif: 0,
    siswaLunas: 0,
    siswaMenunggak: 0,
    diLuarRombel: 0,
    penerimaanPerItem: [],
    piutangPerJenis: [],
    piutangPerTapel: [],
    perKelas: [],
    siswa: [],
    periodeTagihan: '',
    rekapan: [],
    catatan,
  }
}

async function bangun(sekolah: { id: string; nama: string }): Promise<RekapKeuangan> {
  const tapelDiminta = (process.env.AMPSS_TAPEL || '2627').trim()
  const [rombelHtml, belumHtml, siswaHtml, laporanHtml, psbHtml] = await Promise.all([
    ambilHtml(`/rombongan_belajar?r_tapel=${encodeURIComponent(tapelDiminta)}&r_school=${encodeURIComponent(sekolah.id)}&r_kelas=`),
    ambilHtml(`/belum_terbayar?school_2=${encodeURIComponent(sekolah.id)}`),
    ambilHtml('/siswa').catch(() => ''),
    ambilHtml('/report_bank').catch(() => ''),
    ambilHtml('/psb'),
  ])

  if (!rombelHtml.includes(sekolah.nama)) throw new Error(`Rombel ${sekolah.nama} tidak ditemukan di AMPSS.`)
  if (!belumHtml.includes(sekolah.nama)) throw new Error(`Daftar tagihan ${sekolah.nama} tidak ditemukan di AMPSS.`)
  if (!psbHtml.includes('Daftar Tagihan PSB')) throw new Error('Daftar tagihan PSB tidak ditemukan di AMPSS.')

  const rombel = uraiRombel(rombelHtml)
  const sekarang = new Date()
  const psb = saringPsbSekolah(uraiPsb(psbHtml), sekolah.id, rombel.siswa.map((baris) => baris.nis))
  const tagihan = saringTagihanAktif(gabungTagihanPsb(uraiBelumTerbayar(belumHtml), psb), sekarang)
  const tapel = rombel.tapel || tapelDiminta
  const direktori = siswaHtml ? uraiDirektoriSiswa(siswaHtml) : new Map<string, { nama: string; kelas: string }>()
  for (const baris of psb) {
    if (!direktori.has(baris.nis) && baris.nama) direktori.set(baris.nis, { nama: baris.nama, kelas: '—' })
  }
  const penerimaan = laporanHtml ? uraiPenerimaan(laporanHtml, sekolah.nama) : { total: 0, perItem: [] }
  const susunan = susunSiswa(rombel.siswa, direktori, tagihan)

  const siswaAktif = susunan.siswa.filter((baris) => baris.aktif)
  const menunggak = susunan.siswa.filter((baris) => baris.status === 'Menunggak')

  const hasil: RekapKeuangan = {
    sekolah: sekolah.nama,
    sekolahId: sekolah.id,
    tapel,
    diambilPada: new Date().toISOString(),
    piutang: menunggak.reduce((jumlah, baris) => jumlah + baris.tunggakan, 0),
    penerimaanHariIni: penerimaan.total,
    siswaAktif: siswaAktif.length,
    siswaLunas: siswaAktif.filter((baris) => baris.status === 'Lunas').length,
    siswaMenunggak: menunggak.length,
    diLuarRombel: menunggak.filter((baris) => !baris.aktif).length,
    penerimaanPerItem: penerimaan.perItem,
    piutangPerJenis: jumlahkanPos(
      tagihan.map((baris) => [jenisItem(baris.kode, namaItem(baris.kode)), baris.jumlah] as [string, number]),
    ),
    piutangPerTapel: jumlahkanPos(tagihan.map((baris) => [labelTapel(baris.tapel), baris.jumlah] as [string, number])).sort((a, b) =>
      b.nama.localeCompare(a.nama, 'id'),
    ),
    perKelas: rekapKelas(susunan.siswa),
    siswa: susunan.siswa,
    periodeTagihan: labelPeriodeBerjalan(tapel, sekarang),
    rekapan: susunRekapanTagihan(rombel.siswa, direktori, tagihan, tapel, sekarang),
  }
  simpanan.set(sekolah.id, { at: Date.now(), data: hasil, rincian: susunan.rincian })
  return hasil
}

async function muatRekapSekolah(sekolah: { id: string; nama: string }, segar: boolean, unit?: string, sampaiTanggal?: string) {
  const ada = simpanan.get(sekolah.id)
  if (!segar && ada && Date.now() - ada.at < UMUR_CACHE_MS) {
    const rekap = await overlayRekapKeuangan(ada.data, ada.rincian, unit, sampaiTanggal)
    const registriPindah = await muatRegistriSiswaPindah(unit)
    return terapkanPengecualianPindahPadaRekap(rekap, registriPindah)
  }
  let jalan = tugas.get(sekolah.id)
  if (!jalan) {
    jalan = bangun(sekolah).finally(() => {
      tugas.delete(sekolah.id)
    })
    tugas.set(sekolah.id, jalan)
  }
  const data = await jalan
  const tersimpan = simpanan.get(sekolah.id)
  const rekap = await overlayRekapKeuangan(data, tersimpan?.rincian || new Map(), unit, sampaiTanggal)
  const registriPindah = await muatRegistriSiswaPindah(unit)
  return terapkanPengecualianPindahPadaRekap(rekap, registriPindah)
}

export async function muatRekapKeuangan(segar = false, unit?: string, sampaiTanggal?: string): Promise<RekapKeuangan> {
  if (ampssDiblokir()) {
    const sekolah = sekolahDariUnit(unit)
    const nama = sekolah?.nama || kanonNamaUnit(unit) || String(unit || '').trim() || 'Sekolah'
    return rekapKosong(nama, PESAN_AMPSS_NONAKTIF)
  }
  const sekolah = sekolahDariUnit(unit)
  if (!sekolah) {
    const nama = kanonNamaUnit(unit) || String(unit || '').trim() || 'unit ini'
    return rekapKosong(
      nama,
      `Data tagihan AMPSS untuk unit ${nama} belum tersedia. Angka di bawah tidak mengambil data unit lain.`,
    )
  }
  return muatRekapSekolah(sekolah, segar, unit, sampaiTanggal)
}

const UNIT_GABUNGAN = ['Kartasura', 'Nogosari', 'Cepogo'] as const

function jumlahkanPosGabung(daftar: PosUang[][]): PosUang[] {
  const peta = new Map<string, number>()
  for (const grup of daftar) {
    for (const item of grup) {
      peta.set(item.nama, (peta.get(item.nama) || 0) + item.jumlah)
    }
  }
  return [...peta.entries()]
    .map(([nama, jumlah]) => ({ nama, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama, 'id'))
}

/** Gabungkan Kartasura, Nogosari, dan Cepogo. Unit tanpa data AMPSS tetap kosong, tanpa menggagalkan unit lain. */
export async function muatRekapKeuanganSemuaUnit(segar = false, sampaiTanggal?: string): Promise<RekapKeuangan> {
  const hasil = await Promise.all(
    UNIT_GABUNGAN.map(async (unit) => {
      try {
        return { unit, data: await muatRekapKeuangan(segar, unit, sampaiTanggal) }
      } catch (error) {
        const pesan = error instanceof Error ? error.message : `Unit ${unit} belum dapat dimuat.`
        return { unit, data: rekapKosong(unit, `${unit}: ${pesan}`) }
      }
    }),
  )
  const catatan = [...new Set(hasil.map((item) => item.data.catatan).filter((item): item is string => Boolean(item)))]
  const siswa = hasil
    .flatMap((item) => item.data.siswa.map((baris) => ({ ...baris, unit: item.unit })))
    .sort((a, b) => b.tunggakan - a.tunggakan || a.nama.localeCompare(b.nama, 'id'))
  const gabung: RekapKeuangan = {
    sekolah: 'Semua unit',
    sekolahId: '',
    tapel: hasil.find((item) => item.data.tapel)?.data.tapel || '',
    diambilPada: new Date().toISOString(),
    piutang: hasil.reduce((jumlah, item) => jumlah + item.data.piutang, 0),
    penerimaanHariIni: hasil.reduce((jumlah, item) => jumlah + item.data.penerimaanHariIni, 0),
    siswaAktif: hasil.reduce((jumlah, item) => jumlah + item.data.siswaAktif, 0),
    siswaLunas: hasil.reduce((jumlah, item) => jumlah + item.data.siswaLunas, 0),
    siswaMenunggak: hasil.reduce((jumlah, item) => jumlah + item.data.siswaMenunggak, 0),
    diLuarRombel: hasil.reduce((jumlah, item) => jumlah + item.data.diLuarRombel, 0),
    penerimaanPerItem: jumlahkanPosGabung(hasil.map((item) => item.data.penerimaanPerItem)),
    piutangPerJenis: jumlahkanPosGabung(hasil.map((item) => item.data.piutangPerJenis)),
    piutangPerTapel: jumlahkanPosGabung(hasil.map((item) => item.data.piutangPerTapel)),
    perKelas: hasil.flatMap((item) =>
      item.data.perKelas.map((kelas) => ({ ...kelas, kelas: `${item.unit} · ${kelas.kelas}` })),
    ),
    siswa,
    periodeTagihan: hasil.find((item) => item.data.periodeTagihan)?.data.periodeTagihan || '',
    rekapan: hasil.flatMap((item) =>
      item.data.rekapan.map((baris) => ({ ...baris, kelas: `${item.unit} · ${baris.kelas}` })),
    ),
    catatan: catatan.join(' '),
    subsidiYatim: {
      siswa: hasil.reduce((jumlah, item) => jumlah + (item.data.subsidiYatim?.siswa || 0), 0),
      nominal: hasil.reduce((jumlah, item) => jumlah + (item.data.subsidiYatim?.nominal || 0), 0),
      baris: hasil.flatMap((item) =>
        (item.data.subsidiYatim?.baris || []).map((baris) => ({ ...baris, kelas: `${item.unit} · ${baris.kelas}` })),
      ),
    },
  }
  const registriPerUnit = new Map(
    await Promise.all(UNIT_GABUNGAN.map(async (unit) => [unit, await muatRegistriSiswaPindah(unit)] as const)),
  )
  return terapkanPengecualianPindahPadaRekapGabungan(gabung, registriPerUnit)
}

/** Rekap kelayakan administrasi ujian ASAS. Tidak mengubah cache tagihan umum. */
export async function muatRekapSyaratAsas(segar = false, unit?: string): Promise<RekapSyaratAsas> {
  const rekap = await muatRekapKeuangan(segar, unit)
  const sekolah = sekolahDariUnit(unit)
  const peta = sekolah ? simpanan.get(sekolah.id)?.rincian || new Map<string, RincianTagihan[]>() : new Map<string, RincianTagihan[]>()
  const daftar = await muatPembayaranKasTerverifikasi(unit).catch(() => [])
  const kunci = await muatKunciYatim(unit).catch(() => new Set<string>())
  const registriPindah = await muatRegistriSiswaPindah(unit)

  const siswa = rekap.siswa
    .filter((baris) => baris.aktif && !siswaPindahDariKeuangan(registriPindah, baris))
    .map((baris) => {
      if (baris.yatim || nisTermasukYatim(kunci, baris.nis)) {
        return evaluasiSyaratAsas(baris, [])
      }
      const sumber = (peta.get(baris.nis) || []).map((item) => ({ ...item }))
      const rincian =
        daftar.length === 0
          ? sumber
          : terapkanPembayaranKeDetail(
              {
                nis: baris.nis,
                nama: baris.nama,
                kelas: baris.kelas,
                tunggakan: baris.tunggakan,
                status: baris.status,
                rincian: sumber,
              },
              daftar,
            ).rincian
      return evaluasiSyaratAsas(baris, rincian)
    })
    .sort(
      (a, b) =>
        a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.nama.localeCompare(b.nama, 'id'),
    )

  return {
    sekolah: rekap.sekolah,
    tapel: rekap.tapel,
    diambilPada: rekap.diambilPada,
    batasBulan: BATAS_BULAN_SYARAT_ASAS,
    labelBatas: LABEL_BATAS_SYARAT_ASAS,
    siswa,
  }
}

/** Rekap syarat pengambilan rapor ASAS (Semester Ganjil TA 2026/2027). */
export async function muatRekapPengambilanRaporAsas(segar = false, unit?: string): Promise<RekapPengambilanRaporAsas> {
  const rekap = await muatRekapKeuangan(segar, unit)
  const sekolah = sekolahDariUnit(unit)
  const peta = sekolah ? simpanan.get(sekolah.id)?.rincian || new Map<string, RincianTagihan[]>() : new Map<string, RincianTagihan[]>()
  const daftar = await muatPembayaranKasTerverifikasi(unit).catch(() => [])
  const kunci = await muatKunciYatim(unit).catch(() => new Set<string>())
  const registriPindah = await muatRegistriSiswaPindah(unit)

  const siswa = rekap.siswa
    .filter((baris) => baris.aktif && !siswaPindahDariKeuangan(registriPindah, baris))
    .map((baris) => {
      if (baris.yatim || nisTermasukYatim(kunci, baris.nis)) {
        return evaluasiSyaratPengambilanRaporAsas(baris, [])
      }
      const sumber = (peta.get(baris.nis) || []).map((item) => ({ ...item }))
      const rincian =
        daftar.length === 0
          ? sumber
          : terapkanPembayaranKeDetail(
              {
                nis: baris.nis,
                nama: baris.nama,
                kelas: baris.kelas,
                tunggakan: baris.tunggakan,
                status: baris.status,
                rincian: sumber,
              },
              daftar,
            ).rincian
      return evaluasiSyaratPengambilanRaporAsas(baris, rincian)
    })
    .sort(
      (a, b) =>
        a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.nama.localeCompare(b.nama, 'id'),
    )

  return {
    sekolah: rekap.sekolah,
    tapel: rekap.tapel,
    diambilPada: rekap.diambilPada,
    batasBulan: BATAS_BULAN_SPP_PENGAMBILAN_RAPOR,
    labelBatas: LABEL_BATAS_SPP_PENGAMBILAN_RAPOR,
    labelBatasSpp: LABEL_BATAS_SPP_PENGAMBILAN_RAPOR,
    labelBatasKatering: LABEL_BATAS_KATERING_PENGAMBILAN_RAPOR,
    periodeSyarat: JUDUL_PERIODE_PENGAMBILAN_RAPOR,
    siswa,
  }
}

export async function muatDetailTunggakan(nis: string, unit?: string, tanggal?: string): Promise<DetailTunggakan | null> {
  if (ampssDiblokir()) return null
  if (!/^\d{3,12}$/.test(nis)) return null
  const sekolah = sekolahDariUnit(unit)
  if (!sekolah) return null
  const rekap = await muatRekapSekolah(sekolah, false, unit)
  const siswa = rekap.siswa.find((baris) => baris.nis === nis || cocokNisKeuangan(nis, baris.nis))
  if (!siswa) return null
  const registriPindah = await muatRegistriSiswaPindah(unit)
  if (siswaPindahDariKeuangan(registriPindah, siswa)) return null
  const peta = simpanan.get(sekolah.id)?.rincian || new Map<string, RincianTagihan[]>()
  return overlayDetailTunggakan(susunDetailTunggakan(siswa, false, peta), unit, tanggal)
}

function angkaNis(nilai?: string) {
  return String(nilai || '').replace(/\D/g, '')
}

function cocokNisKeuangan(kandidat: string, nisAmpss: string) {
  const a = angkaNis(kandidat)
  const b = angkaNis(nisAmpss)
  if (a.length < 3 || b.length < 3) return false
  return a === b || b.endsWith(a) || a.endsWith(b)
}

function susunDetailTunggakan(
  siswa: SiswaTunggakan,
  ketatWali = false,
  peta: Map<string, RincianTagihan[]> = new Map(),
): DetailTunggakan {
  const sumber = peta.get(siswa.nis) || []
  const aktif = ketatWali ? saringRincianPortalWali(sumber) : sumber
  const tunggakan = aktif.reduce((jumlah, item) => jumlah + item.jumlah, 0)
  return {
    nis: siswa.nis,
    nama: siswa.nama,
    kelas: siswa.kelas,
    tunggakan,
    status: tunggakan > 0 ? 'Menunggak' : 'Lunas',
    rincian: aktif,
  }
}

/** Rincian tunggakan ananda untuk Portal Wali: SPP/katering hanya s.d. bulan berjalan. */
export async function muatTunggakanWali(kunciNis: string[], unit?: string): Promise<DetailTunggakan[]> {
  if (ampssNonaktif()) return []
  const unik = [...new Set(kunciNis.map(angkaNis).filter((nilai) => nilai.length >= 3))]
  if (unik.length === 0) return []
  const rekap = await muatRekapKeuangan(false, unit)
  const sekolah = sekolahDariUnit(unit)
  const peta = sekolah ? simpanan.get(sekolah.id)?.rincian : undefined
  const hasil: DetailTunggakan[] = []
  const sudah = new Set<string>()
  for (const siswa of rekap.siswa) {
    if (!unik.some((kunci) => cocokNisKeuangan(kunci, siswa.nis))) continue
    if (sudah.has(siswa.nis)) continue
    sudah.add(siswa.nis)
    hasil.push(susunDetailTunggakan(siswa, true, peta))
  }
  return overlayDaftarTunggakan(hasil, unit)
}
