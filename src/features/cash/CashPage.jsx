import { useEffect, useMemo, useState } from 'react'
import Button from '../../components/ui/Button'
import Calendar from '../../components/ui/Calendar'
import Dropdown from '../../components/ui/Dropdown'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import { useBusiness } from '../../context/BusinessContext'
import { formatMoney } from '../../utils/format'
import { addDays, toDateStr } from '../agenda/time'
import { listBarbers } from '../barbers/api'
import { listExpenseCategories } from '../expenses/api'
import { listProducts } from '../products/api'
import { listServices } from '../services/api'
import { METHODS, METHOD_LABEL, deleteMovement, listMovementsByRange, watchCashChanges } from './api'
import QuickMovement from './components/QuickMovement'
import styles from './CashPage.module.css'

const PAGE = 50 // filas que se muestran por vez (sin lecturas extra)

const RANGES = [
  { value: 'week', label: 'Última semana', days: 7 },
  { value: 'month', label: 'Último mes', days: 30 },
  { value: '3m', label: 'Últimos 3 meses', days: 90 },
  { value: '6m', label: 'Últimos 6 meses', days: 180 },
  { value: 'year', label: 'Último año', days: 365 },
  { value: 'custom', label: 'A elección' },
]

const FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'income', label: 'Ingresos' },
  { value: 'expense', label: 'Egresos' },
  ...METHODS,
]

const norm = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const dmy = (s) => s.split('-').reverse().join('/')
const dm = (s) => s.split('-').reverse().slice(0, 2).join('/')
const pad = (n) => String(n).padStart(2, '0')
const sum = (list) => list.reduce((total, m) => total + (m.amount || 0), 0)

// createdAt llega como Timestamp de Firestore (o como Date en lo recién cargado).
const createdOf = (m) => (m.createdAt?.toDate ? m.createdAt.toDate() : m.createdAt instanceof Date ? m.createdAt : null)

// Fechas ya descargadas: lista de tramos {from, to} ('YYYY-MM-DD', ambos incluidos), sin superposición.
// Parte de un período pedido, devuelve los tramos que todavía no se descargaron.
const missingParts = (covered, from, to) => {
  let parts = [[from, to]]
  covered.forEach((c) => {
    parts = parts.flatMap(([a, b]) => {
      if (c.to < a || c.from > b) return [[a, b]]
      const out = []
      if (c.from > a) out.push([a, addDays(c.from, -1)])
      if (c.to < b) out.push([addDays(c.to, 1), b])
      return out
    })
  })
  return parts
}

// Suma un tramo descargado y une los que quedan pegados o superpuestos.
const addCovered = (covered, from, to) => {
  const sorted = [...covered, { from, to }].sort((x, y) => x.from.localeCompare(y.from))
  const out = []
  sorted.forEach((c) => {
    const last = out[out.length - 1]
    if (last && c.from <= addDays(last.to, 1)) {
      if (c.to > last.to) last.to = c.to
    } else {
      out.push({ ...c })
    }
  })
  return out
}

const mergeById = (prev, fetched) => {
  const map = new Map(prev.map((m) => [m.id, m]))
  fetched.forEach((m) => map.set(m.id, m))
  return [...map.values()]
}

function DateField({ label, value, onChange }) {
  return (
    <Dropdown
      trigger={({ open, toggle }) => (
        <button
          type="button"
          className={`${styles.dateBtn} ${open ? styles.open : ''}`}
          onClick={toggle}
          aria-label={label}
        >
          <Icon name="calendar" size={16} />
          <span>
            {label}: {dmy(value)}
          </span>
          <Icon name="chevronDown" size={16} />
        </button>
      )}
    >
      {(close) => (
        <Calendar
          value={value}
          onSelect={(d) => {
            onChange(d)
            close()
          }}
        />
      )}
    </Dropdown>
  )
}

export default function CashPage() {
  const { business } = useBusiness()
  const today = toDateStr(new Date())

  const [rangeKey, setRangeKey] = useState('week')
  const [customFrom, setCustomFrom] = useState(() => addDays(toDateStr(new Date()), -6))
  const [customTo, setCustomTo] = useState(() => toDateStr(new Date()))
  // Todo lo descargado en esta visita (se reutiliza al cambiar de período) y qué fechas cubre.
  const [all, setAll] = useState([])
  const [covered, setCovered] = useState([])
  const [failedKey, setFailedKey] = useState(null)
  const [error, setError] = useState('')
    const [outdated, setOutdated] = useState(false) // otro dispositivo cambió la caja desde que se cargó
  const [barbers, setBarbers] = useState([])
  const [services, setServices] = useState([])
  const [products, setProducts] = useState([])
  const [expenseCategories, setExpenseCategories] = useState([])
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [modal, setModal] = useState(null) // 'income' | 'expense' | null
  const [confirming, setConfirming] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const preset = RANGES.find((r) => r.value === rangeKey)
  const from = rangeKey === 'custom' ? customFrom : addDays(today, -(preset.days - 1))
  const to = rangeKey === 'custom' ? customTo : today
  const valid = from <= to

  // Barberos, servicios y artículos: una sola carga por visita (nombres de barbero y conceptos del alta).
  useEffect(() => {
    listBarbers(business.id).then(setBarbers).catch(() => { })
    listServices(business.id)
      .then((list) => setServices(list.filter((s) => s.active)))
      .catch(() => { })
        listProducts(business.id).then(setProducts).catch(() => {})
    listExpenseCategories(business.id).then(setExpenseCategories).catch(() => {})
  }, [business.id])

  // Solo se descargan las fechas del período que todavía no se leyeron en esta visita.
  // Cambiar entre períodos ya cubiertos no consume lecturas.
  const missing = useMemo(
    () => (valid ? missingParts(covered, from, to) : []),
    [valid, covered, from, to]
  )
  const missingKey = missing.map(([a, b]) => `${a}_${b}`).join('|')
  const loading = missing.length > 0 && failedKey !== missingKey

  useEffect(() => {
    if (!missing.length) return
    let off = false
    Promise.all(missing.map(([a, b]) => listMovementsByRange(business.id, a, b)))
      .then((results) => {
        if (off) return
        setAll((prev) => mergeById(prev, results.flat()))
        setCovered((prev) => missing.reduce((acc, [a, b]) => addCovered(acc, a, b), prev))
        setError('')
      })
      .catch(() => {
        if (off) return
                setError('No se pudieron cargar los movimientos.')
        setFailedKey(missing.map(([a, b]) => `${a}_${b}`).join('|'))
      })
    return () => {
      off = true
    }
  }, [business.id, missing])

  // Escucha el aviso de cambios (1 lectura por cambio): el botón Actualizar aparece solo si otro dispositivo
  // agregó o eliminó movimientos.
  useEffect(() => watchCashChanges(business.id, () => setOutdated(true)), [business.id])

  // Descarta lo guardado y vuelve a leer el período actual.
  const refresh = () => {
    setAll([])
    setCovered([])
    setFailedKey(null)
    setError('')
    setOutdated(false)
  }

  const barberOf = (m) => m.barberName || barbers.find((b) => b.id === m.barberId)?.name || ''

  const list = useMemo(
    () => (valid && !loading ? all.filter((m) => m.date >= from && m.date <= to) : []),
    [valid, loading, all, from, to]
  )

  const stats = useMemo(() => {
    const income = list.filter((m) => m.type === 'income')
    const expense = list.filter((m) => m.type === 'expense')
    const byMethod = Object.fromEntries(
      METHODS.map((m) => [m.value, sum(income.filter((i) => i.method === m.value))])
    )
    return {
      income: sum(income),
      incomeCount: income.length,
      expense: sum(expense),
      expenseCount: expense.length,
      byMethod,
    }
  }, [list])
  const net = stats.income - stats.expense
  const avg = stats.incomeCount ? Math.round(stats.income / stats.incomeCount) : 0

  const rows = useMemo(() => {
    const q = norm(search.trim())
    const ms = (m) => createdOf(m)?.getTime() ?? 0
    return list
      .filter((m) => {
        if (filter === 'income' || filter === 'expense') return m.type === filter
        if (filter !== 'all') return m.method === filter
        return true
      })
      .filter(
        (m) =>
          !q ||
          norm(`${m.category} ${m.clientName ?? ''} ${barberOf(m)} ${m.note ?? ''}`).includes(q)
      )
      .sort((a, b) => b.date.localeCompare(a.date) || ms(b) - ms(a))
    // barberOf depende de `barbers`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, filter, search, barbers])

  const whenOf = (m) => {
    const d = createdOf(m)
    // La hora solo se muestra si el movimiento se cargó el mismo día que su fecha
    return d && toDateStr(d) === m.date ? `${dm(m.date)} ${pad(d.getHours())}:${pad(d.getMinutes())}` : dm(m.date)
  }

  const onSaved = (movement) => {
    setAll((l) => mergeById(l, [{ ...movement, createdAt: new Date() }]))
    setModal(null)
  }

  const remove = async () => {
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteMovement(business.id, confirming.id)
      setAll((l) => l.filter((m) => m.id !== confirming.id))
      setConfirming(null)
    } catch {
      setDeleteError('No se pudo eliminar. Intentá de nuevo.')
    } finally {
      setDeleting(false)
    }
  }

  const pickRange = (v) => {
    setRangeKey(v)
    setLimit(PAGE)
  }
  const dash = (value) => (loading ? '—' : value)
  const signed = (n) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${formatMoney(Math.abs(n))}`

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Caja</h1>
          <p className={styles.sub}>Ingresos, egresos y movimientos de tu negocio</p>
        </div>
        <div className={styles.headerActions}>
          <Button onClick={() => setModal('expense')}>
            <span className={styles.sign}>−</span> Nuevo egreso
          </Button>
          <Button primary onClick={() => setModal('income')}>
            <Icon name="plus" size={17} /> Nuevo ingreso
          </Button>
        </div>
      </header>

      <div className={styles.toolbar}>
        <Select
          variant="toolbar"
          label="Período"
          value={rangeKey}
          onChange={pickRange}
          options={RANGES}
        />
        {rangeKey === 'custom' ? (
          <>
            <DateField label="Desde" value={customFrom} onChange={(d) => { setCustomFrom(d); setLimit(PAGE) }} />
            <DateField label="Hasta" value={customTo} onChange={(d) => { setCustomTo(d); setLimit(PAGE) }} />
          </>
        ) : (
          <span className={styles.rangeText}>
            {dmy(from)} – {dmy(to)}
          </span>
        )}
      
      </div>

      {!valid && <div className={styles.error}>La fecha "Desde" es posterior a la fecha "Hasta".</div>}
            {(outdated || error) && (
        <div className={`${styles.banner} ${error ? styles.error : styles.notice}`}>
          <span>{error || 'Se registraron cambios en la caja desde otro dispositivo.'}</span>
          <Button onClick={refresh} disabled={loading}>
            Actualizar
          </Button>
        </div>
      )}

      <section className={styles.metrics} aria-label="Resumen del período">
        <article className={styles.metric}>
          <span className={`${styles.metricIcon} ${styles.green}`}>
            <Icon name="trophy" />
          </span>
          <div>
            <span className={styles.metricLabel}>Ingresos</span>
            <strong className={stats.income > 0 ? styles.positive : ''}>
              {dash(signed(stats.income))}
            </strong>
            <small>{dash(`${stats.incomeCount} ${stats.incomeCount === 1 ? 'ingreso' : 'ingresos'}`)}</small>
          </div>
        </article>
        <article className={styles.metric}>
          <span className={`${styles.metricIcon} ${styles.red}`}>
            <span className={styles.sign}>−</span>
          </span>
          <div>
            <span className={styles.metricLabel}>Egresos</span>
            <strong className={stats.expense > 0 ? styles.negative : ''}>
              {dash(signed(-stats.expense))}
            </strong>
            <small>{dash(`${stats.expenseCount} ${stats.expenseCount === 1 ? 'egreso' : 'egresos'}`)}</small>
          </div>
        </article>
        <article className={styles.metric}>
          <span className={styles.metricIcon}>
            <Icon name="dollar" />
          </span>
          <div>
            <span className={styles.metricLabel}>Saldo neto</span>
            <strong className={net > 0 ? styles.positive : net < 0 ? styles.negative : ''}>
              {dash(signed(net))}
            </strong>
            <small>Ingresos − egresos</small>
          </div>
        </article>
        <article className={styles.metric}>
          <span className={styles.metricIcon}>
            <Icon name="dollar" />
          </span>
          <div>
            <span className={styles.metricLabel}>Promedio por ingreso</span>
            <strong>{dash(formatMoney(avg))}</strong>
            <small>Ingresos ÷ cantidad de ingresos</small>
          </div>
        </article>
      </section>

      <div className={styles.methods}>
        {METHODS.map((m) => (
          <span key={m.value}>
            {m.label}: <b>{dash(formatMoney(stats.byMethod[m.value]))}</b>
          </span>
        ))}
      </div>

      <div className={styles.columns}>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2>Movimientos</h2>
            <p>{loading ? 'Cargando…' : `${rows.length} ${rows.length === 1 ? 'movimiento' : 'movimientos'}`}</p>
          </div>

          <div className={styles.filters}>
            <label className={styles.searchWrap}>
              <Icon name="search" size={18} />
              <input
                type="search"
                aria-label="Buscar movimiento"
                placeholder="Buscar por concepto, cliente o barbero..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setLimit(PAGE)
                }}
              />
            </label>
            <div className={styles.seg} role="group" aria-label="Filtrar movimientos">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  className={filter === f.value ? styles.on : ''}
                  aria-pressed={filter === f.value}
                  onClick={() => {
                    setFilter(f.value)
                    setLimit(PAGE)
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className={`${styles.row} ${styles.thead}`} aria-hidden="true">
            <span />
            <span>Concepto / Detalle</span>
            <span className={styles.headCells}>
              <span>Barbero</span>
              <span>Fecha</span>
              <span>Medio</span>
            </span>
            <span className={styles.right}>Monto</span>
            <span />
          </div>

          {loading ? (
            <p className={styles.empty}>Cargando movimientos…</p>
          ) : rows.length === 0 ? (
            <p className={styles.empty}>No hay movimientos para mostrar en este período.</p>
          ) : (
            rows.slice(0, limit).map((m) => {
              const income = m.type === 'income'
              const detail = m.clientName || m.note || ''
              return (
                <div className={styles.row} key={m.id}>
                  <span className={`${styles.ico} ${income ? styles.up : styles.down}`}>
                    {income ? '+' : '−'}
                  </span>
                  <div className={styles.concept}>
                    <strong>{m.category || 'Sin concepto'}</strong>
                    {detail && <small>{detail}</small>}
                  </div>
                  <div className={styles.cells}>
                    <span>{barberOf(m) || '—'}</span>
                    <span>{whenOf(m)}</span>
                    <span>{METHOD_LABEL[m.method] ?? '—'}</span>
                  </div>
                  <strong className={`${styles.amount} ${income ? styles.positive : styles.negative}`}>
                    {income ? '+' : '-'}
                    {formatMoney(m.amount || 0)}
                  </strong>
                  <button
                    type="button"
                    className={styles.del}
                    aria-label="Eliminar movimiento"
                    onClick={() => {
                      setDeleteError('')
                      setConfirming(m)
                    }}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              )
            })
          )}

          {!loading && rows.length > limit && (
            <div className={styles.more}>
              <Button onClick={() => setLimit((n) => n + PAGE)}>
                Ver más ({rows.length - limit} restantes)
              </Button>
            </div>
          )}
        </section>

        <aside className={styles.panel}>
          <div className={styles.panelHead}>
            <h2>Distribución de ingresos</h2>
            <p>Por medio de pago</p>
          </div>
          {METHODS.map((m) => {
            const value = stats.byMethod[m.value]
            const pct = stats.income ? Math.round((value / stats.income) * 100) : 0
            return (
              <div className={styles.dist} key={m.value}>
                <span>{m.label}</span>
                <div className={styles.bar}>
                  <i style={{ width: `${loading ? 0 : pct}%` }} />
                </div>
                <b>{dash(`${pct}%`)}</b>
                <small>{dash(formatMoney(value))}</small>
              </div>
            )
          })}
        </aside>
      </div>

      {modal && (
        <Modal
          title={modal === 'income' ? 'Nuevo ingreso' : 'Nuevo egreso'}
          icon="dollar"
          sheet
          onClose={() => setModal(null)}
        >
          <QuickMovement
            key={modal}
            initialType={modal}
            services={services}
            products={products}
            showDate
            expenseCategories={expenseCategories}
            onSaved={onSaved}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}

      {confirming && (
        <Modal title="Eliminar movimiento" icon="trash" sheet onClose={() => setConfirming(null)}>
          <p className={styles.confirmText}>
            ¿Eliminar {confirming.type === 'income' ? 'el ingreso' : 'el egreso'} <b>{confirming.category}</b> de{' '}
            <b>{formatMoney(confirming.amount || 0)}</b> del {dmy(confirming.date)}? Se descuenta de la caja.
            {confirming.appointmentId && ' El turno seguirá Completado.'}
          </p>
          {deleteError && <p className={styles.errorText}>{deleteError}</p>}
          <div className={styles.confirmActions}>
            <Button onClick={() => setConfirming(null)} disabled={deleting}>
              Cancelar
            </Button>
            <Button danger onClick={remove} disabled={deleting}>
              Eliminar
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}