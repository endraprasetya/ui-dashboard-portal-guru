'use client'

import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { unitDariAkun } from '@/lib/siswa'

const UNIT = ['Nogosari', 'Kartasura', 'Cepogo']

type Profil = {
  username?: string
  nama_lengkap?: string
  unit?: string
  email?: string
  no_wa?: string
  alamat_rumah?: string
  target_id?: string
  [key: string]: unknown
}

export function EditProfilGuru({
  user,
  onTutup,
  onSimpan,
}: {
  user: Profil
  onTutup: () => void
  onSimpan: (user: Profil) => void
}) {
  const [username, setUsername] = useState(String(user.username || ''))
  const [password, setPassword] = useState('')
  const [nama, setNama] = useState(String(user.nama_lengkap || ''))
  const [unit, setUnit] = useState(unitDariAkun(user) || 'Nogosari')
  const [email, setEmail] = useState(String(user.email || ''))
  const [wa, setWa] = useState(String(user.no_wa || ''))
  const [alamat, setAlamat] = useState(String(user.alamat_rumah || ''))
  const [pesan, setPesan] = useState('')
  const [menyimpan, setMenyimpan] = useState(false)

  const simpan = async (event: FormEvent) => {
    event.preventDefault()
    const usernameBaru = username.trim()
    const namaBaru = nama.trim()
    if (usernameBaru.length < 3) {
      setPesan('Username minimal 3 karakter.')
      return
    }
    if (namaBaru.length < 3) {
      setPesan('Nama lengkap wajib diisi.')
      return
    }
    if (password && password.length < 4) {
      setPesan('Password baru minimal 4 karakter, atau kosongkan bila tidak diganti.')
      return
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setPesan('Format email belum benar. Kosongkan bila tidak diisi.')
      return
    }
    setMenyimpan(true)
    setPesan('')
    const usernameLama = String(user.username || '').trim()
    const payload: Record<string, string | null> = {
      username: usernameBaru,
      nama_lengkap: namaBaru,
      unit,
      email: email.trim() || null,
      no_wa: wa.trim() || null,
      alamat_rumah: alamat.trim() || null,
    }
    if (password) payload.password = password
    let { data, error } = await supabase.from('users').update(payload).eq('username', usernameLama).select('username')
    if (error && /column|schema cache|email|no_wa|alamat_rumah/i.test(error.message || '')) {
      const inti: Record<string, string> = { username: usernameBaru, nama_lengkap: namaBaru, unit }
      if (password) inti.password = password
      const ulang = await supabase.from('users').update(inti).eq('username', usernameLama).select('username')
      setMenyimpan(false)
      if (!ulang.error && ulang.data?.length) {
        const berikut: Profil = { ...user, username: usernameBaru, nama_lengkap: namaBaru, unit }
        localStorage.setItem('user_session', JSON.stringify(berikut))
        onSimpan(berikut)
      }
      setPesan(
        ulang.error
          ? ulang.error.message
          : 'Username, nama, dan unit tersimpan. Email, WhatsApp, dan alamat menunggu kolom baru. Jalankan supabase/migrations/20261209_users_profil_opsional.sql di SQL Editor Supabase.',
      )
      return
    }
    setMenyimpan(false)
    if (error) {
      setPesan(error.message)
      return
    }
    if (!data?.length) {
      setPesan('Akun tidak ditemukan. Muat ulang halaman lalu coba lagi.')
      return
    }
    const berikut: Profil = {
      ...user,
      username: usernameBaru,
      nama_lengkap: namaBaru,
      unit,
      email: email.trim(),
      no_wa: wa.trim(),
      alamat_rumah: alamat.trim(),
    }
    localStorage.setItem('user_session', JSON.stringify(berikut))
    onSimpan(berikut)
    onTutup()
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="Edit Profil">
      <form onSubmit={simpan} className="max-h-[92vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900">Edit Profil</h2>
            <p className="mt-1 text-xs text-slate-500">Email, nomor WhatsApp, dan alamat rumah boleh dikosongkan.</p>
          </div>
          <button type="button" onClick={onTutup} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label="Tutup">
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-4 grid gap-3">
          <label className="text-xs font-bold text-slate-700">
            Username
            <input value={username} onChange={(event) => setUsername(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-semibold" />
          </label>
          <label className="text-xs font-bold text-slate-700">
            Password baru
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Kosongkan jika tidak diganti" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-semibold" autoComplete="new-password" />
          </label>
          <label className="text-xs font-bold text-slate-700">
            Nama lengkap
            <input value={nama} onChange={(event) => setNama(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-semibold" />
          </label>
          <label className="text-xs font-bold text-slate-700">
            Unit
            <select value={unit} onChange={(event) => setUnit(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-semibold">
              {[...new Set([unit, ...UNIT])].filter(Boolean).map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-700">
            Email
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Opsional" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-semibold" />
          </label>
          <label className="text-xs font-bold text-slate-700">
            No. WhatsApp
            <input value={wa} onChange={(event) => setWa(event.target.value)} placeholder="Opsional" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-semibold" />
          </label>
          <label className="text-xs font-bold text-slate-700">
            Alamat rumah
            <textarea value={alamat} onChange={(event) => setAlamat(event.target.value)} placeholder="Opsional" rows={3} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-semibold" />
          </label>
        </div>
        {pesan ? <p className="mt-3 text-xs font-semibold text-amber-800">{pesan}</p> : null}
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onTutup} className="flex-1 rounded-xl border py-2.5 text-sm font-bold text-slate-700">
            Batal
          </button>
          <button type="submit" disabled={menyimpan} className="flex-1 rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white disabled:opacity-60">
            {menyimpan ? 'Menyimpan…' : 'Simpan profil'}
          </button>
        </div>
      </form>
    </div>
  )
}
