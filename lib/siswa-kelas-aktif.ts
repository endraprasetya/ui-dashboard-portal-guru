import { normalKelas } from '@/lib/qiroah'

export type BarisSiswaMin = {
  id_siswa?: string | null
  nis?: string | null
  nama_siswa?: string | null
  kelas?: string | null
  unit?: string | null
  status?: string | null
  keterangan?: string | null
  catatan?: string | null
}

/** Nomor urut resmi per kelas (Nogosari putri A/B/C/D). Murid pindah tidak ada di daftar ini. */
export const URUTAN_ABSEN_RESMI: Record<string, readonly string[]> = {
  '2C': [
    'Adiba Shakila Aulia Rahmawan',
    'Afifah Al Keysa',
    'Aisyah Izzatunnisa',
    'Alya Afsheen Azizah',
    'Amira Ainun Mahya',
    'Aqila Fariza Kiamay',
    'As Syifa',
    'Aushafia Lubna Sugiyarto',
    'Fia Aida Effendi',
    'Hanifah Hasya Hasibah',
    'Hasna Al Huwaida',
    'Malika Ainun Az Zahwa',
    'Mariyah Amatul Fattah',
    'Maryam Izza Ahmad',
    'Marzia Zharifa',
    'Mysha Anindya Putri',
    'Nabila Syakira',
    'Neylah Al Qorny',
    'Pincessa Elmirandha Gazala',
    'Salma Ash Shofiya',
    'Shofiyyah Muthmainnah Al Batuul',
    'Zayyan Jameela',
    "Salwa 'Abidah",
  ],
  '3C': [
    'Aisyah Syakila',
    'ALMEERA HABIBAH ILHAMI',
    'Asiyah Naznin',
    'Berlianna Ashiilah Putri Purwanto',
    'Chayra Fayyola Nadhifa',
    'Deandra Zevania Alryananda',
    'FATIMAH AMIRA HANUM',
    'Hafshoh Al Jannah',
    'HAJAR',
    'HALWA ALESHA SETIYAWAN',
    'HASNA FAIRUZ SALSABILA',
    'HAWA',
    'HAWWA HUWAIDAH',
    'Khansa Khoirunisa',
    'Khansa Soffina Fauziah',
    'Loveina Chelsea Alexandra',
    'Nabila Aulia Putri',
    'Nadira Izzah Almeera',
    'Putri Nayla Az Zahra',
    'Razna Nabighah El Afifah',
    'Rizqia Al Niswa',
    'SARAH QAYLA',
    'SHAHIA SHEZA',
    'Shakira Ulung',
    'Sukma Pawening Srimulyanto',
    'Syafina Aska Fauziah',
    'Zahra Aulia Muchlis',
  ],
  '3D': [
    'Aisyah Ayudia Inara',
    "Aiza Nida'ul Karimah",
    'Alesha Naufalyn Fikria',
    'Amara Khanza Nadira',
    "ASY SYIFA'",
    'AZKADINA KHANZA SYAHIRA',
    'FALIHAH',
    'GHUMAISHA',
    'Hafshoh Nazihah Prayogi',
    'HAWA',
    'HILYAH NAFISAH',
    'Khayla Sherly Rafani',
    'Khayra Aulia Haruka',
    'LANIKA INTANA AFSHEEN',
    'MARYAM MUNTAHA',
    'Najwa Adiba Kanza',
    'NAYLA SALMA AZZAHRA',
    'Nayyara Faranisa Asmi',
    'Ramadhaniza Yumna Budiyanti',
    'RUMAYSHA',
    'Ruqayyah Maratus Sholihah',
    'SHAKILA KHOIRUNNISA',
    'Shofiyah An Nadzifah',
    'UNAISAH',
    'Wafira Hasna Aulia',
    'ZAHRA ANINDITA RAFIFA RIHAB',
    'Bunga Arsyla Ilaika',
  ],
  '4C': [
    'ADIBA RAFENDA NUR RAMADHANI',
    "AISYAH NAFI'ATUDAWAM",
    'AISYAH NUR JANNAH',
    'ALVYATULLAILA FATHIMATUZZAHRA',
    'AQILLA FARIZA MUFIA',
    'AZIZAH',
    'CHAYLA ARSYL OKY PRASETYA',
    'CHAYRA NADHIFA UTOMO',
    'ERLYTA FAYYOLA RAHMADHANI',
    'HURREM TRISA ALESA WIJAYA',
    'KHAIRINA ALESHA ABIDAH',
    'Khanza Azalia Zahratusita',
    'MAURHA FRISA RACHMATYA',
    'Najwa Mikayla Azzahra',
    'RAFFASYA AZRIEL ALFARIZKI',
    'RAHIL SYAKILA SANTOSO',
    'Rindu Jannah',
    'Syakira Adzkiya Karima',
    'TSABITA IFADATA',
    'TSALITSA NAUFALYN FIKRIA RABBANI',
    "ZOYA AZ'ZAHRA",
    'Hansa Qonitah',
  ],
  '4D': [
    'Aisyah Amaturrahman Mubarok',
    'Akifa Naila',
    'Alina Ramadhani',
    'Aliya Sarah Hajar',
    'Azizah Al Atsariyah',
    'Cherilian Fathiyatuzahra',
    'Elmira Kei Tsabitha',
    'Gisa Anggritia',
    'Hallabah Khansa Mulyono',
    'Hilya Hasna Fashihah',
    "Hilya 'Izzati Al Asy'Ari",
    'Husna Khoyrunisa',
    'Jeena Ameera Andjani Widyasworo',
    'Kirana Oktaviani',
    'Nayyara Rizhani Wibowo',
    'Safinatunnajah Izma Naifa',
    'Shasta Yasmita Elsalafyna',
    'Shofiyah Nada Razani',
    'Ummu Kultsum',
    'Aslaira Ghaitsafiya',
  ],
  '5C': [
    "Abdillah Hasna' Khoirunissa",
    'Aisyah Mardhiyyah',
    'Anin Nabilah',
    'Annisa Hasna Humaira',
    'Asmaul Hanifatul Hafidhoh',
    'Asyifa Rahma Ishvari',
    'Avariella Hana Wardhani',
    'Bellvania Cinta Kirana',
    "Fathimah Yumna Asy Syifa'",
    'Hanifah',
    'Hilya Maliha Syarif',
    'Khalisah Nur Lutfia',
    'Kirana Budhi Laksana',
    'Layla Zahrotu Nisa',
    'Linda Zidqi Sholihin',
    'Naila Khanza',
    'Naura Anida Supriyanto',
    'Oriyana Kawahhara Wijayatri',
    'Qothiifah',
    'Queisha Anya',
    'Rachel Awigya Maheswari',
    'Salma Putri Endrawati',
    'Shakila Chelsea Alesha',
    'Tenri Habibah',
    'Ulya Khodijah',
    'Wafa Luthfiya Azzahra',
    'Aisha Syifa Putri Wibowo',
    'Hasna Fatimah Arrosyid',
  ],
  '6C': [
    'ADIBA ZAHRA PUTRI EFFRINA',
    'AFIQAH INARA PUTRI',
    "'AISYAH",
    'ALMIRA RANIA RAHMI',
    "ASMA' AMIRA ZAHRANI",
    'ASMA DHIYA FAIZAH',
    'ATHAYA KHANSA KHALISHA MAZEA',
    'AZIZAH ZAHRA',
    "BILQIS QURROTA A'YUN",
    'DELVANIA SAFA DWITAMA',
    'FAIQOTUDZDZIHNI',
    'FARAH ARIF',
    'FARANNISA',
    'FARHANA MAULIDA HAMED',
    'FAYRUZ',
    'KAMILA ASH SHOLIHAH',
    'MARYAM TSABITA',
    'NADHIRA SHAQUILA RAMADHANI',
    'NADHIRA THAFANA RAMADHANI',
    'NAJWA PUTRI SHOLEHA',
    'NIDAUSSHANUM ALKHOFIYA',
    'RAIHANAH',
    'SALMA AMADIA',
    'SHANITA AL HUSNA',
    'VAZZA AIDA',
    'WARDAH ALHUMAIRA',
    'AFIQAH NUR SHAKILA',
    'SHAKILA ALIVIA LUBNA SUPARNO',
  ],
}

const NIS_MURID_PINDAH = new Set(['1831'])

const NAMA_MURID_PINDAH = new Set(
  [
    'MUTHOHIROTUN RINDANG WARDANI',
    'Almayra Rusdiana Padma Winata',
    'Firzanah Aira Aathifah',
    'Khumaira Wardatu Shaliha',
  ].map((nama) => normalNamaCocok(nama)),
)

export function kunciKelasAbsen(kelas?: string | null) {
  return normalKelas(String(kelas || ''))
}

export function normalNamaCocok(nama?: string | null) {
  return String(nama || '')
    .toLowerCase()
    .replace(/[`´’]/g, "'")
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function namaSamaUrutanResmi(a: string, b: string) {
  if (a === b) return true
  if (a.length >= 8 && b.length >= 8 && (a.includes(b) || b.includes(a))) return true
  const kataA = a.split(/\s+/).filter((k) => k.length > 1)
  const kataB = b.split(/\s+/).filter((k) => k.length > 1)
  if (kataA.length >= 2 && kataB.length >= 2 && kataA[0] === kataB[0] && kataA[1] === kataB[1]) return true
  if (kataA.length >= 2 && kataB.length >= 2 && kataA[0] === kataB[0] && kataA[kataA.length - 1] === kataB[kataB.length - 1]) {
    return true
  }
  return false
}

export function nisDariBaris(row?: BarisSiswaMin | null) {
  const nis = String(row?.nis ?? '').trim()
  if (nis) return nis
  return String(row?.id_siswa ?? '').trim()
}

function teksStatusPindah(row: BarisSiswaMin) {
  return [row.status, row.keterangan, row.catatan, row.nama_siswa]
    .map((item) => String(item || ''))
    .join(' ')
}

export function adalahMuridPindah(row?: BarisSiswaMin | null) {
  if (!row) return false
  const nis = nisDariBaris(row)
  if (nis && NIS_MURID_PINDAH.has(nis)) return true
  const nama = normalNamaCocok(row.nama_siswa)
  if (nama && NAMA_MURID_PINDAH.has(nama)) return true
  for (const dikenal of NAMA_MURID_PINDAH) {
    if (namaSamaUrutanResmi(nama, dikenal)) return true
  }
  if (/\bpindah\b/i.test(teksStatusPindah(row))) {
    const namaUpper = String(row.nama_siswa || '').toUpperCase()
    if (
      namaUpper.includes('MUTHOHIROTUN') ||
      namaUpper.includes('ALMAYRA') ||
      namaUpper.includes('FIRZANAH') ||
      namaUpper.includes('KHUMAIRA')
    ) {
      return true
    }
  }
  return false
}

export function saringMuridAktif<T extends BarisSiswaMin>(daftar: T[], tampilkanMuridPindah = false): T[] {
  if (tampilkanMuridPindah) return [...daftar]
  return daftar.filter((row) => !adalahMuridPindah(row))
}

export function indeksUrutanAbsenResmi(nama: string, kelas: string) {
  const kunci = kunciKelasAbsen(kelas)
  const daftar = URUTAN_ABSEN_RESMI[kunci]
  if (!daftar?.length) return -1
  const n = normalNamaCocok(nama)
  for (let i = 0; i < daftar.length; i++) {
    if (namaSamaUrutanResmi(n, normalNamaCocok(daftar[i]))) return i
  }
  return -1
}

export function kelasPakaiUrutanAbsenResmi(kelas?: string | null) {
  return Boolean(URUTAN_ABSEN_RESMI[kunciKelasAbsen(kelas)])
}

/** Nomor absen tetap dari daftar resmi (1..N), tidak bergeser jika murid pindah/tidak ada di DB. */
export function nomorAbsenResmiUntukNama(nama?: string | null, kelas?: string | null) {
  const idx = indeksUrutanAbsenResmi(String(nama || ''), String(kelas || ''))
  return idx >= 0 ? String(idx + 1) : ''
}

/** Urutkan siswa satu kelas: nomor absen resmi, lalu abjad Indonesia. */
export function urutkanSiswaAbsenResmi<T extends BarisSiswaMin>(daftar: T[], kelas: string): T[] {
  const k = kunciKelasAbsen(kelas)
  const punyaResmi = Boolean(URUTAN_ABSEN_RESMI[k])
  return [...daftar].sort((a, b) => {
    if (!punyaResmi) {
      return String(a.nama_siswa || '').localeCompare(String(b.nama_siswa || ''), 'id')
    }
    const ia = indeksUrutanAbsenResmi(String(a.nama_siswa || ''), kelas)
    const ib = indeksUrutanAbsenResmi(String(b.nama_siswa || ''), kelas)
    const ta = ia >= 0 ? ia : 9999
    const tb = ib >= 0 ? ib : 9999
    if (ta !== tb) return ta - tb
    return String(a.nama_siswa || '').localeCompare(String(b.nama_siswa || ''), 'id')
  })
}

/** Filter murid pindah + urut absen resmi per kelas (unit tetap dari pemanggil). */
export function siapkanDaftarSiswaModulAktif<T extends BarisSiswaMin>(
  daftar: T[],
  opts?: { kelas?: string; tampilkanMuridPindah?: boolean },
): T[] {
  const kelas = opts?.kelas ? String(opts.kelas).trim() : ''
  const aktif = saringMuridAktif(daftar, opts?.tampilkanMuridPindah)
  if (kelas) return urutkanSiswaAbsenResmi(aktif, kelas)
  const perKelas = new Map<string, T[]>()
  for (const row of aktif) {
    const k = String(row.kelas || '').trim() || '_'
    const daftarKelas = perKelas.get(k) || []
    daftarKelas.push(row)
    perKelas.set(k, daftarKelas)
  }
  const gabung: T[] = []
  for (const [k, anggota] of perKelas) {
    gabung.push(...(k === '_' ? anggota : urutkanSiswaAbsenResmi(anggota, k)))
  }
  return gabung.sort(
    (a, b) =>
      String(a.kelas || '').localeCompare(String(b.kelas || ''), 'id', { numeric: true }) ||
      indeksUrutanAbsenResmi(String(a.nama_siswa || ''), String(a.kelas || '')) -
        indeksUrutanAbsenResmi(String(b.nama_siswa || ''), String(b.kelas || '')) ||
      String(a.nama_siswa || '').localeCompare(String(b.nama_siswa || ''), 'id'),
  )
}

export function bandingkanSiswaAbsenResmi(a: BarisSiswaMin, b: BarisSiswaMin) {
  const ka = String(a.kelas || '')
  const kb = String(b.kelas || '')
  const ua = indeksUrutanAbsenResmi(String(a.nama_siswa || ''), ka)
  const ub = indeksUrutanAbsenResmi(String(b.nama_siswa || ''), kb)
  if (ka === kb && kelasPakaiUrutanAbsenResmi(ka) && ua >= 0 && ub >= 0) return ua - ub
  if (ka !== kb) return ka.localeCompare(kb, 'id', { numeric: true })
  return String(a.nama_siswa || '').localeCompare(String(b.nama_siswa || ''), 'id')
}