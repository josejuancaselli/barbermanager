import { useEffect } from 'react'
import Icon from './Icon'
import styles from './Modal.module.css'

// `sheet`: modal angosto que en celular sube desde abajo.
export default function Modal({ title, subtitle, icon, wide, sheet, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className={`${styles.overlay} ${sheet ? styles.bottom : ''}`} data-modal>
      <div
        className={`${styles.modal} ${wide ? styles.wide : ''} ${sheet ? styles.sheet : ''}`}
        role="dialog" aria-modal="true"
        aria-label={title}
      >
        <div className={styles.head}>
          {icon && <Icon name={icon} size={36} />}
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