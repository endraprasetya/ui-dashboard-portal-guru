/** Mode pemeliharaan dari env server atau publik (nilai persis `true`). */
export function pemeliharaanAktif() {
  return (
    process.env.NEXT_PUBLIC_MAINTENANCE_MODE === 'true' || process.env.MAINTENANCE_MODE === 'true'
  )
}

/** Rute internal untuk rewrite middleware — halaman kosong tanpa data. */
export const RUTE_PEMELIHARAAN_INTERNAL = '/maintenance-mode'