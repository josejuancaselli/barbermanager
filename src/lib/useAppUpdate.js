import { useEffect } from 'react'

// Detecta una versión nueva publicada (version.json) y recarga la página.
// - force: true  → recarga de inmediato, aunque haya un formulario abierto.
// - force: false → espera a que no haya ningún modal abierto.
// Se revisa cada 5 minutos y cada vez que la pestaña vuelve a estar visible.

const CHECK_EVERY = 5 * 60 * 1000
const MIN_GAP = 60 * 1000 // nunca recarga más de una vez por minuto (evita bucles)
const KEY = 'bm:reloaded'

export default function useAppUpdate() {
  useEffect(() => {
    if (import.meta.env.DEV) return
    const current = import.meta.env.VITE_BUILD_ID
    let waiting = null

    const reload = () => {
      try {
        const last = Number(sessionStorage.getItem(KEY)) || 0
        if (Date.now() - last < MIN_GAP) return
        sessionStorage.setItem(KEY, String(Date.now()))
      } catch {
        // sin sessionStorage: se recarga igual
      }
      window.location.reload()
    }

    const apply = (force) => {
      if (force || !document.querySelector('[data-modal]')) return reload()
      if (waiting) return
      waiting = setInterval(() => {
        if (document.querySelector('[data-modal]')) return
        clearInterval(waiting)
        waiting = null
        reload()
      }, 2000)
    }

    const check = async () => {
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
        if (!res.ok) return
        const v = await res.json()
        if (v.id && v.id !== current) apply(v.force)
      } catch {
        // sin conexión o respuesta inválida: se reintenta en la próxima revisión
      }
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }

    const timer = setInterval(check, CHECK_EVERY)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      clearInterval(waiting)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
}