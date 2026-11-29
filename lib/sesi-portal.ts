/** Header identitas sesi portal (localStorage) untuk API yang mengunci data per unit. */
export function headerSesiPortal(): HeadersInit {
  if (typeof window === 'undefined') return {}
  try {
    const mentah = window.localStorage.getItem('user_session')
    const user = mentah ? (JSON.parse(mentah) as { username?: string }) : null
    const username = String(user?.username || '').trim()
    return username ? { 'x-portal-username': username } : {}
  } catch {
    return {}
  }
}
