'use client'

import { useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { unitDariAkun } from '@/lib/siswa'
import { Lock, User, LogIn, ShieldAlert, Eye, EyeOff } from 'lucide-react'

export function Login({
  onLoginSuccess,
  judulPortal = 'Portal Guru',
  subjudul = 'SD Islam Terpadu Al Madinah',
  tombolMasuk = 'Masuk ke Portal Guru',
}: {
  onLoginSuccess: (user: any) => void
  judulPortal?: string
  subjudul?: string
  tombolMasuk?: string
}) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMsg('')

    const usernameValue = username.trim()
    const passwordValue = password

    if (!usernameValue || !passwordValue) {
      setErrorMsg('Username dan password wajib diisi.')
      setLoading(false)
      return
    }

    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('username', usernameValue)
        .eq('password', passwordValue)
        .limit(1)

      if (error) {
        const pesan = error.message || ''
        const kode = String((error as { code?: string }).code || '')
        const barisKosong = kode === 'PGRST116' || /JSON object requested/i.test(pesan)
        const dbLokal =
          kode === 'DB_ERROR' ||
          kode === 'DB_HTTP_ERROR' ||
          kode === 'MAINTENANCE' ||
          /Variabel DB_HOST|DB_USER|DB_NAME|ECONNREFUSED|Access denied|ETIMEDOUT|ENOTFOUND|pemeliharaan/i.test(pesan)
        setErrorMsg(
          barisKosong
            ? 'Username atau password tidak sesuai. Jika akun baru ditambahkan, pastikan data user sudah tersimpan di database.'
            : dbLokal
              ? kode === 'MAINTENANCE' || /pemeliharaan/i.test(pesan)
                ? 'Aplikasi dalam mode pemeliharaan. Set MAINTENANCE_MODE=false di .env.local lalu restart dev server.'
                : 'Koneksi database gagal di localhost. Isi DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, dan NEXT_PUBLIC_APP_URL=http://localhost:3000 di .env.local (salin dari Environment Variables di Vercel).'
              : /Invalid API key|JWT/i.test(pesan)
                ? 'Koneksi penyimpanan Supabase gagal. Periksa NEXT_PUBLIC_SUPABASE_URL/KEY (login memakai MySQL via /api/db).'
                : 'Tidak dapat memeriksa akun saat ini. Silakan coba lagi.',
        )
        return
      }

      const baris = Array.isArray(data) ? data[0] : null
      if (!baris || !String(baris.username || '').trim()) {
        setErrorMsg('Username atau password tidak sesuai. Pastikan akun sudah terdaftar dengan benar di database.')
        return
      }

      const { password: _sandi, ...tanpaSandi } = baris
      const userData = {
        ...tanpaSandi,
        target_id: baris.target_id || baris.id_user || baris.username,
        nama_lengkap: baris.nama_lengkap || baris.nama || baris.username,
        unit: unitDariAkun(tanpaSandi),
        role: String(baris.role || 'Ustadz').trim(),
        is_pemeriksa_hq: baris.is_pemeriksa_hq,
      }

      localStorage.setItem('user_session', JSON.stringify(userData))
      onLoginSuccess(userData)
    } catch (err) {
      const pesan = err instanceof Error ? err.message : ''
      setErrorMsg(
        /Failed to fetch|NetworkError|ECONNREFUSED/i.test(pesan)
          ? 'Tidak dapat menjangkau server (/api/db). Pastikan npm run dev aktif dan NEXT_PUBLIC_APP_URL=http://localhost:3000.'
          : 'Terjadi kesalahan koneksi sistem.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg">
            <Lock className="size-7" />
          </div>
          <h1 className="text-2xl font-black text-slate-900">{judulPortal}</h1>
          <p className="text-xs text-slate-500">{subjudul}</p>
        </div>

        {errorMsg && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-semibold leading-relaxed text-red-700">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">Username</label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 size-4 text-slate-400" />
              <input
                type="text"
                required
                autoComplete="username"
                placeholder="Masukkan username persis..."
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-2.5 pl-10 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 size-4 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="Masukkan password..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-2.5 pl-10 pr-10 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute right-3 top-2.5 rounded-md p-0.5 text-slate-400 transition hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-extrabold text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? (
              'Memverifikasi Akun...'
            ) : (
              <>
                <LogIn className="size-4" /> {tombolMasuk}
              </>
            )}
          </button>
        </form>

        <div className="text-center pt-2 border-t border-slate-100">
          <p className="text-[11px] text-slate-400">
            Portal Terintegrasi SD IT Al Madinah (Kartasura, Nogosari, Cepogo)
          </p>
        </div>
      </div>
    </div>
  )
}
