import { useState } from 'react'
import Icon from './Icon'
import styles from './Calendar.module.css'

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const pad = (n) => String(n).padStart(2, '0')
const str = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`

// Calendario mensual. `value` y `onSelect` usan 'YYYY-MM-DD'. La semana empieza en lunes.
export default function Calendar({ value, onSelect }) {
  const base = value ? new Date(`${value}T00:00:00`) : new Date()
  const [view, setView] = useState({ y: base.getFullYear(), m: base.getMonth() })

  const now = new Date()
  const today = str(now.getFullYear(), now.getMonth(), now.getDate())

  const offset = (new Date(view.y, view.m, 1).getDay() + 6) % 7
  const total = new Date(view.y, view.m + 1, 0).getDate()
  const cells = [...Array(offset).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)]

  const title = new Date(view.y, view.m, 1).toLocaleDateString('es-AR', {
    month: 'long',
    year: 'numeric',
  })

  const go = (delta) => {
    const d = new Date(view.y, view.m + delta, 1)
    setView({ y: d.getFullYear(), m: d.getMonth() })
  }

  return (
    <div className={styles.cal}>
      <div className={styles.head}>
        <strong>{title.charAt(0).toUpperCase() + title.slice(1)}</strong>
        <button type="button" onClick={() => go(-1)} aria-label="Mes anterior">
          <Icon name="chevronLeft" size={16} />
        </button>
        <button type="button" onClick={() => go(1)} aria-label="Mes siguiente">
          <Icon name="chevronRight" size={16} />
        </button>
      </div>

      <div className={styles.grid}>
        {WEEK.map((w, i) => (
          <span key={i} className={styles.week}>
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />
          const s = str(view.y, view.m, d)
          const cls = [styles.day, s === value ? styles.sel : '', s === today ? styles.today : '']
          return (
            <button type="button" key={s} className={cls.join(' ')} onClick={() => onSelect(s)}>
              {d}
            </button>
          )
        })}
      </div>
    </div>
  )
}