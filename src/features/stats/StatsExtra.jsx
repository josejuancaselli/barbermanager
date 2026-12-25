import { formatMoney } from '../../utils/format'
import { RankBars } from './StatsCharts'
import chart from './StatsCharts.module.css'
import styles from './StatsExtra.module.css'

// Barra de proporciones con su leyenda: cada parte muestra valor y porcentaje.
export function SplitBar({ parts, money = false }) {
  const total = parts.reduce((t, p) => t + p.value, 0)
  const fmt = (v) => (money ? formatMoney(v) : String(v))
  return (
    <div>
      <div className={styles.split} role="img" aria-label={parts.map((p) => `${p.label}: ${fmt(p.value)}`).join(', ')}>
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <i key={p.label} style={{ flex: `${p.value} 1 0`, background: p.color }} />
          ))}
      </div>
      <ul className={styles.splitLegend}>
        {parts.map((p) => (
          <li key={p.label}>
            <i style={{ background: p.color }} />
            <span>{p.label}</span>
            <b>{total ? Math.round((p.value / total) * 100) : 0}%</b>
            <small>{fmt(p.value)}</small>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Ranking de cantidades (no de plata) con barras horizontales.
export function CountBars({ rows, color }) {
  const max = Math.max(...rows.map((r) => r.count), 1)
  return (
    <div className={chart.rankList}>
      {rows.map((r) => (
        <div key={r.name}>
          <div className={chart.rankTop}>
            <span className={chart.rankName}>{r.name}</span>
            <span className={chart.rankVal}>
              <b>{r.count}</b>
            </span>
          </div>
          <div className={chart.rankTrack}>
            <i style={{ width: `${(r.count / max) * 100}%`, background: color }} />
          </div>
        </div>
      ))}
    </div>
  )
}

// Lista de datos sueltos: etiqueta a la izquierda, valor a la derecha.
export function Facts({ rows }) {
  return (
    <dl className={styles.facts}>
      {rows.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

// Ingresos divididos por tipo (turnos y otros): cada columna muestra su total, cuántos cobros y el detalle por concepto.
export function IncomeTypes({ parts }) {
  return (
    <div className={styles.types}>
      {parts.map((p) => (
        <div key={p.label}>
          <p className={styles.typeLabel}>{p.label}</p>
          <strong className={styles.typeTotal}>{formatMoney(p.amount)}</strong>
          <small className={styles.typeSub}>
            {p.count} {p.count === 1 ? 'cobro' : 'cobros'}
          </small>
          {p.rows.length > 0 ? (
            <RankBars rows={p.rows} color={p.color} sub={(r) => `${r.count}×`} />
          ) : (
            <p className={styles.note}>Sin ingresos de este tipo.</p>
          )}
        </div>
      ))}
    </div>
  )
}