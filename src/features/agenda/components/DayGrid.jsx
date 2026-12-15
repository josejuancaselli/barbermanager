import { useEffect, useState } from 'react'
import { fmtTime, toDateStr } from '../time'
import { normalizeStatus } from '../status'
import styles from './DayGrid.module.css'

const HOUR = 96
const SNAP = 15
const HEAD = 44

export default function DayGrid({
  date,
  items,
  loading,
  rangeStart,
  rangeEnd,
  columns,
  colorOf,
  onSlot,
  onSelect,
}) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(id)
  }, [])

  // Una sola columna sin nombre = negocio sin barberos (o con uno): sin encabezados.
  const single = columns.length === 1 && !columns[0].name

  const first = Math.min(rangeStart * 60, ...items.map((i) => i.startMin))
  const last = Math.max(rangeEnd * 60, ...items.map((i) => i.endMin))
  const from = Math.floor(first / 60)
  const to = Math.ceil(last / 60)
  const hours = Array.from({ length: to - from }, (_, i) => from + i)
  const total = (to - from) * HOUR
  const top = (min) => ((min - from * 60) / 60) * HOUR

  const nowMin = now.getHours() * 60 + now.getMinutes()
  const showNow = date === toDateStr(now) && nowMin >= from * 60 && nowMin <= to * 60

  const onBodyClick = (e, barberId) => {
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top
    const min = from * 60 + Math.floor(((y / HOUR) * 60) / SNAP) * SNAP
    onSlot(Math.min(min, 24 * 60 - SNAP), barberId)
  }

  const inColumn = (c) => (single ? items : items.filter((i) => (i.barberId ?? null) === c.id))

  return (
    <div className={`${styles.grid} ${loading ? styles.loading : ''}`}>
      <div className={styles.labels} style={{ marginTop: single ? 0 : HEAD, height: total }}>
        {hours.map((h) => (
          <span key={h} className={styles.hour} style={{ top: top(h * 60) }}>
            {fmtTime(h * 60)}
          </span>
        ))}
      </div>

      <div className={styles.cols}>
        {columns.map((c) => (
          <div key={c.id ?? 'none'} className={styles.col} style={{ '--bc': c.color }}>
            {!single && (
              <div className={styles.head} style={{ height: HEAD }}>
                <i />
                {c.name}
              </div>
            )}
            <div
              className={`${styles.body} ${c.color ? styles.tinted : ''}`}
              style={{ height: total, '--hour': `${HOUR}px` }}
              onClick={(e) => onBodyClick(e, c.id)}
            >
              {hours.map((h) => (
                <div key={h} className={styles.half} style={{ top: top(h * 60 + 30) }} />
              ))}
              {inColumn(c).map((a) => {
                const h = Math.max(((a.endMin - a.startMin) / 60) * HOUR - 2, 18)
                const compact = h < 40
                return (
                  <button
                    type="button"
                    key={a.id}
                    className={`${styles.block} ${compact ? styles.compact : ''} ${styles[normalizeStatus(a.status)] ?? ''}`}
                    style={{
                      top: top(a.startMin) + 1,
                      height: h,
                      '--bc': c.color ?? colorOf(a.barberId),
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelect(a)
                    }}
                  >
                    <strong>{a.clientName || 'Sin nombre'}</strong>
                    <span>
                      {fmtTime(a.startMin)}
                      {compact ? '' : `–${fmtTime(a.endMin)}`}
                      {a.serviceName && ` · ${a.serviceName}`}
                    </span>
                  </button>
                )
              })}
              {showNow && <div className={styles.now} style={{ top: top(nowMin) }} />}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}