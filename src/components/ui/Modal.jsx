import { useEffect, useRef } from 'react'
import Icon from './Icon'
import styles from './Modal.module.css'

// `sheet`: modal angosto que en celular sube desde abajo.
export default function Modal({ title, subtitle, icon, wide, sheet, onClose, children, badge }) {
  const overlay = useRef(null)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // En celular, cuando aparece el teclado, el modal se levanta por encima de él (así no tapa el campo
  // que se está escribiendo). Se mide con visualViewport: el espacio que ocupa el teclado abajo.
  useEffect(() => {
    const vv = window.visualViewport
    const el = overlay.current
    if (!vv || !el) return
    const fit = () => {
      const covered = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
      el.style.paddingBottom = covered > 80 ? `${covered}px` : ''
    }
    fit()
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
    return () => {
      vv.removeEventListener('resize', fit)
      vv.removeEventListener('scroll', fit)
      el.style.paddingBottom = ''
    }
  }, [])

  return (
    <div ref={overlay} className={`${styles.overlay} ${sheet ? styles.bottom : ''}`} data-modal>
      <div
        className={`${styles.modal} ${wide ? styles.wide : ''} ${sheet ? styles.sheet : ''}`}
        role="dialog" aria-modal="true"
        aria-label={title}
      >
        <div className={styles.head}>
          {icon &&
            (badge ? (
              <span className={styles.badge}>
                <Icon name={icon} size={22} />
              </span>
            ) : (
              <Icon name={icon} size={36} />
            ))}
          <div className={styles.titles}>
            <h2 className={styles.title}>{title}</h2>
            {subtitle && <p className={styles.sub}>{subtitle}</p>}
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}