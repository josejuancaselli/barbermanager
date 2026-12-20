import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import styles from './InfoTip.module.css'

// Signo "?" dentro de un círculo. Al hacer click abre un globo ámbar con una explicación breve.
// Se cierra con otro click, al tocar afuera o con Escape.
export default function InfoTip({ label, text }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const pop = useRef(null)
  const id = useId()

  // Si el globo se sale de la pantalla por la derecha, se abre hacia la izquierda
  useLayoutEffect(() => {
    if (open && pop.current.getBoundingClientRect().right > window.innerWidth - 12) {
      pop.current.classList.add(styles.right)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (!root.current.contains(e.target)) setOpen(false)
    }
    // En captura y con stopPropagation, para que Escape cierre solo el globo y no un modal que esté abierto
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <span ref={root} className={styles.root}>
      <button
        type="button"
        className={`${styles.btn} ${open ? styles.open : ''}`}
        aria-label={`Qué muestra: ${label}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        ?
      </button>
      {open && (
        <span ref={pop} id={id} role="note" className={styles.pop}>
          {text}
        </span>
      )}
    </span>
  )
}