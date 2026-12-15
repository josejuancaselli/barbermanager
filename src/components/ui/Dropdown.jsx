import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import styles from './Dropdown.module.css'

// Desplegable propio. `trigger({ open, toggle })` dibuja el botón y `children(close)` el contenido.
export default function Dropdown({ trigger, align = 'left', className = '', children }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const pop = useRef(null)

  // Si abajo no entra, se abre hacia arriba (sin estado: se ajusta la clase directamente)
  useLayoutEffect(() => {
    if (!open) return
    const p = pop.current.getBoundingClientRect()
    const r = root.current.getBoundingClientRect()
    if (p.bottom > window.innerHeight - 16 && r.top > p.height + 12) {
      pop.current.classList.add(styles.up)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (!root.current.contains(e.target)) setOpen(false)
    }
    // En captura y con stopPropagation, para que Escape cierre solo el desplegable y no el modal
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
    <div ref={root} className={`${styles.root} ${className}`}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div ref={pop} className={`${styles.pop} ${align === 'right' ? styles.right : ''}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}