import { Fragment, useState } from 'react'
import { formatMoney } from '../../utils/format'
import { LONG_DAYS } from './stats'
import styles from './StatsCharts.module.css'

const INCOME = '#16845a'
const EXPENSE = '#c8323a'
const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const short = (n) =>
  n >= 1e6
    ? `$${(n / 1e6).toFixed(1).replace('.0', '').replace('.', ',')}M`
    : n >= 1e3
      ? `$${Math.round(n / 1e3)}K`
      : `$${Math.round(n)}`

// Techo del eje: 4 tramos iguales con un paso "redondo" (1, 2, 2.5, 5 o 10 × potencia de 10).
const niceMax = (v) => {
  if (v <= 0) return 4
  const raw = v / 4
  const p = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].find((m) => raw <= m * p) * p
  return step * 4
}

// Ingresos y egresos en el tiempo: dos barras por período.
export function TimeBars({ buckets }) {
  const [hover, setHover] = useState(null)
  const top = niceMax(Math.max(...buckets.flatMap((b) => [b.income, b.expense]), 0))
  const step = Math.ceil(buckets.length / 12)
  const last = buckets.length - 1

  return (
    <div className={styles.timeBars}>
      <div className={styles.legend}>
        <span>
          <i style={{ background: INCOME }} /> Ingresos
        </span>
        <span>
          <i style={{ background: EXPENSE }} /> Egresos
        </span>
      </div>
      <div className={styles.plot}>
        {[0, 1, 2, 3, 4].map((k) => (
          <div className={styles.gridLine} style={{ bottom: `${k * 25}%` }} key={k}>
            <span>{short((top / 4) * k)}</span>
          </div>
        ))}
        <div className={styles.cols}>
          {buckets.map((b, i) => (
            <div
              key={b.key}
              className={`${styles.col} ${hover === i ? styles.hot : ''}`}
              tabIndex={0}
              role="img"
              aria-label={`${b.title}: ingresos ${formatMoney(b.income)}, egresos ${formatMoney(b.expense)}`}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
            >
              <i className={styles.inc} style={{ height: `${(b.income / top) * 100}%` }} />
              <i className={styles.exp} style={{ height: `${(b.expense / top) * 100}%` }} />
              {hover === i && (
                <div
                  className={`${styles.tip} ${i < 2 ? styles.tipLeft : i > last - 2 ? styles.tipRight : ''}`}
                >
                  <strong>{b.title}</strong>
                  <span>
                    <i style={{ background: INCOME }} /> Ingresos {formatMoney(b.income)}
                  </span>
                  <span>
                    <i style={{ background: EXPENSE }} /> Egresos {formatMoney(b.expense)}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.xLabels}>
        {buckets.map((b, i) => (
          <span key={b.key}>{i % step === 0 ? b.label : ''}</span>
        ))}
      </div>
    </div>
  )
}

// Dona de medios de pago con el total al centro.
export function Donut({ items, total }) {
  const R = 46
  const C = 2 * Math.PI * R
  const live = items
    .filter((i) => i.amount > 0)
    .map((it, i, all) => ({ ...it, before: all.slice(0, i).reduce((t, x) => t + x.amount, 0) }))
  return (
    <div className={styles.donutBox}>
      <svg viewBox="0 0 120 120" className={styles.donut} role="img" aria-label="Distribución de ingresos por medio de pago">
        <circle cx="60" cy="60" r={R} fill="none" stroke="#eeedf6" strokeWidth="16" />
        {live.map((it) => {
          const len = (it.amount / total) * C
          const gap = live.length > 1 ? 2 : 0
          return (
            <circle
              key={it.value}
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke={it.color}
              strokeWidth="16"
              strokeDasharray={`${Math.max(len - gap, 0)} ${C}`}
              strokeDashoffset={-(it.before / total) * C}
              transform="rotate(-90 60 60)"
            >
              <title>{`${it.label}: ${formatMoney(it.amount)} (${it.pct}%)`}</title>
            </circle>
          )
        })}
        <text x="60" y="56" textAnchor="middle" className={styles.donutLabel}>
          Total
        </text>
        <text x="60" y="71" textAnchor="middle" className={styles.donutValue}>
          {formatMoney(total)}
        </text>
      </svg>
      <ul className={styles.donutLegend}>
        {items.map((it) => (
          <li key={it.value}>
            <i style={{ background: it.color }} />
            <span>{it.label}</span>
            <b>{it.pct}%</b>
            <small>{formatMoney(it.amount)}</small>
          </li>
        ))}
      </ul>
    </div>
  )
}

const AXES = ['Facturación', 'Ticket', 'Ocupación', 'Servicios']

// Radar de rendimiento por barbero; cada eje se mide contra el mejor barbero. Debajo, la tabla con los valores reales.
export function Radar({ rows }) {
  const cx = 190
  const cy = 120
  const R = 80
  const angle = (i) => -Math.PI / 2 + (i * Math.PI) / 2
  const pt = (i, v) => [cx + Math.cos(angle(i)) * R * v, cy + Math.sin(angle(i)) * R * v]
  const poly = (vals) => vals.map((v, i) => pt(i, v).join(',')).join(' ')
  const anchors = ['middle', 'start', 'middle', 'end']

  return (
    <div>
      <div className={styles.legend}>
        {rows.map((r) => (
          <span key={r.key}>
            <i style={{ background: r.color }} /> {r.name}
          </span>
        ))}
      </div>
      <svg viewBox="0 0 380 250" className={styles.radar} role="img" aria-label="Rendimiento por barbero">
        {[0.25, 0.5, 0.75, 1].map((v) => (
          <polygon key={v} points={poly([v, v, v, v])} fill="none" stroke="#e6e5ef" />
        ))}
        {AXES.map((name, i) => {
          const [x, y] = pt(i, 1)
          const [lx, ly] = pt(i, 1.16)
          return (
            <g key={name}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="#e6e5ef" />
              <text
                x={lx}
                y={i === 0 ? ly : i === 2 ? ly + 10 : ly + 4}
                textAnchor={anchors[i]}
                className={styles.axisLabel}
              >
                {name}
              </text>
            </g>
          )
        })}
        {rows.map((r) => (
          <g key={r.key}>
            <polygon points={poly(r.axes)} fill={r.color} fillOpacity="0.16" stroke={r.color} strokeWidth="2" />
            {r.axes.map((v, i) => {
              const [x, y] = pt(i, v)
              return (
                <circle key={AXES[i]} cx={x} cy={y} r="4" fill={r.color} stroke="#fff" strokeWidth="2">
                  <title>{`${r.name} · ${AXES[i]}`}</title>
                </circle>
              )
            })}
          </g>
        ))}
      </svg>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Barbero</th>
              <th>Facturación</th>
              <th>Ticket promedio</th>
              <th>Ocupación</th>
              <th>Servicios</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>
                  <i style={{ background: r.color }} /> {r.name}
                </td>
                <td>{formatMoney(r.income)}</td>
                <td>{formatMoney(r.ticket)}</td>
                <td>{Math.round(r.occupancy * 100)}%</td>
                <td>{r.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>
        Cada eje se mide contra el mejor barbero. Ocupación: tiempo atendido sobre el horario laboral, en los días con
        actividad.
      </p>
    </div>
  )
}

// Cruce servicio × barbero: una barra apilada por barbero, con su total.
export function CrossRows({ rows, legend }) {
  const max = Math.max(...rows.map((r) => r.total), 1)
  return (
    <div>
      <div className={styles.legend}>
        {legend.map((l) => (
          <span key={l.name}>
            <i style={{ background: l.color }} /> {l.name}
          </span>
        ))}
      </div>
      {rows.map((r) => (
        <div className={styles.crossRow} key={r.key}>
          <span className={styles.crossName}>
            <i style={{ background: r.color }} /> {r.name}
          </span>
          <div className={styles.crossTrack}>
            <div className={styles.crossBar} style={{ width: `${(r.total / max) * 100}%` }}>
              {r.segments
                .filter((s) => s.amount > 0)
                .map((s) => (
                  <i
                    key={s.name}
                    style={{ flex: `${s.amount} 1 0`, background: s.color }}
                    title={`${r.name} · ${s.name}: ${formatMoney(s.amount)}`}
                  />
                ))}
            </div>
          </div>
          <b className={styles.crossTotal}>{formatMoney(r.total)}</b>
        </div>
      ))}
    </div>
  )
}

// Mapa de calor: turnos completados por día de la semana y hora de inicio.
export function Heatmap({ heat }) {
  const { cols, grid, max, peak } = heat
  return (
    <div>
      <div className={styles.heatScroll}>
        <div
          className={styles.heat}
          style={{ gridTemplateColumns: `34px repeat(${cols.length}, minmax(18px, 1fr))` }}
        >
          <span />
          {cols.map((h, i) => (
            <span className={styles.heatHour} key={h}>
              {i % 2 === 0 ? h : ''}
            </span>
          ))}
          {grid.map((row, d) => (
            <Fragment key={DAYS[d]}>
              <span className={styles.heatDay}>{DAYS[d]}</span>
              {row.map((n, i) => (
                <span
                  key={cols[i]}
                  className={`${styles.cell} ${peak && peak.day === d && peak.hour === cols[i] ? styles.peak : ''}`}
                  style={{
                    background: n
                      ? `color-mix(in srgb, var(--accent) ${Math.round(18 + (82 * n) / max)}%, #fff)`
                      : '#f1f0f8',
                  }}
                  title={`${LONG_DAYS[d]} ${cols[i]}–${cols[i] + 1} hs: ${n} ${n === 1 ? 'turno' : 'turnos'}`}
                />
              ))}
            </Fragment>
          ))}
        </div>
      </div>
      <div className={styles.heatLegend}>
        <span>Menor</span>
        <i />
        <span>Mayor</span>
      </div>
    </div>
  )
}

// Ranking con barras horizontales (Top servicios y Egresos por concepto).
export function RankBars({ rows, color, ranked = false, sub }) {
  const max = Math.max(...rows.map((r) => r.amount), 1)
  return (
    <div className={styles.rankList}>
      {rows.map((r, i) => (
        <div className={styles.rank} key={r.name}>
          <div className={styles.rankTop}>
            <span className={styles.rankName}>
              {ranked ? `${i + 1}. ` : ''}
              {r.name}
            </span>
            <span className={styles.rankVal}>
              <b>{formatMoney(r.amount)}</b> <small>{sub(r)}</small>
            </span>
          </div>
          <div className={styles.rankTrack}>
            <i style={{ width: `${(r.amount / max) * 100}%`, background: color }} />
          </div>
        </div>
      ))}
    </div>
  )
}