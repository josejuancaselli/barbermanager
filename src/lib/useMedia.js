import { useCallback, useSyncExternalStore } from 'react'

// true mientras se cumple la media query (por ejemplo '(max-width: 720px)'); se actualiza al cambiar el tamaño.
export default function useMedia(query) {
  const subscribe = useCallback(
    (onChange) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    [query]
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}