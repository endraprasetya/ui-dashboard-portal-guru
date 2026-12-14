import type { Metadata } from 'next'
import { EkstrakurikulerHalaman } from '@/components/ekstrakurikuler'

export const metadata: Metadata = {
  title: 'Ekstrakurikuler | Portal Guru',
  description: 'Absensi, materi, nilai praktek, dan keterangan ekstrakurikuler kelas 4–6 SD Islam Terpadu Al Madinah.',
}

export default function HalamanEkstrakurikuler() {
  return <EkstrakurikulerHalaman />
}