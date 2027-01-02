import { useEffect, useMemo, useState } from 'react'
import Button from '../../components/ui/Button'
import Calendar from '../../components/ui/Calendar'
import Dropdown from '../../components/ui/Dropdown'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import SearchBox from '../../components/ui/SearchBox'
import Select from '../../components/ui/Select'
import useMedia from '../../lib/useMedia'
import { useBusiness } from '../../context/BusinessContext'
import { formatMoney } from '../../utils/format'
import { addCovered, mergeById, missingParts } from '../../utils/ranges'
import { addDays, toDateStr } from '../agenda/time'
import { listBarbers } from '../barbers/api'
import { listExpenseCategories } from '../expenses/api'
import { listProducts } from '../products/api'
import { listServices } from '../services/api'
import {
  METHODS,
  METHOD_LABEL,
  deleteMovement,
  listMovementsByRange,
  watchCashChanges,
  watchMovementsByRange,
} from './api'
import MovementDetail from './components/MovementDetail'
import QuickMovement from './components/QuickMovement'
import styles from './CashPage.module.css'

const PAGE = 50 // filas que se muestran por vez (sin lecturas extra)
const LIVE_DAYS = 30 // períodos de hasta 30 días se actualizan en vivo; los más largos, con el botón Actualizar

const RANGES = [
  { value: 'week', label: 'Última semana', days: 7 },
  { value: 'month', label: 'Último mes', days: 30 },
  { value: '3m', label: 'Últimos 3 meses', days: 90 },
  { value: '6m', label: 'Últimos 6 meses', days: 180 },
  { value: 'year', label: 'Último año', days: 365 },
  { value: 'custom', label: 'A elección' },
]

const TYPE_TABS = [
  { value: 'all', label: 'Todos' },
  { value: 'income', label: 'Ingresos' },
  { value: 'expense', label: 'Egresos' },
]

const METHOD_FILTER = [{ value: 'all', label: 'Todos' }, ...METHODS]

// Para el aviso "Déficit semanal", "Superávit mensual"…
const PERIOD_WORD = { week: 'semanal', month: 'mensual', '3m': 'trimestral', '6m': 'semestral', year: 'anual', custom: 'del período' }
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const norm = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const dmy = (s) => s.split('-').reverse().join('/')
// "18–24 dic" (o "28 nov – 4 dic" si cruza de mes)
const shortRange = (a, b) => {
  const [, ma, da] = a.split('-').map(Number)
  const [, mb, db] = b.split('-').map(Number)
  return ma === mb ? `${da}–${db} ${MONTHS[mb - 1]}` : `${da} ${MONTHS[ma - 1]} – ${db} ${MONTHS[mb - 1]}`
}
const dm = (s) => s.split('-').reverse().slice(0, 2).join('/')
const pad = (n) => String(n).padStart(2, '0')
const sum = (list) => list.reduce((total, m) => total + (m.amount || 0), 0)

// createdAt llega como Timestamp de Firestore (o como Date en lo recién cargado).
const createdOf = (m) => (m.createdAt?.toDate ? m.createdAt.toDate() : m.createdAt instanceof Date ? m.createdAt : null)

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
  const isMobile = useMedia('(max-width: 720px)')

  const [rangeKey, setRangeKey] = useState('week')
  const [customFrom, setCustomFrom] = useState(() => addDays(toDateStr(new Date()), -6))
  const [customTo, setCustomTo] = useState(() => toDateStr(new Date()))
  // Todo lo descargado en esta visita (se reutiliza al cambiar de período) y qué fechas cubre.
  const [all, setAll] = useState([])
  const [covered, setCovered] = useState([])
  const [failedKey, setFailedKey] = useState(null)
  // Períodos cortos: movimientos escuchados en vivo (liveKey = período al que corresponden).
  const [liveDocs, setLiveDocs] = useState([])
  const [liveKey, setLiveKey] = useState(null)
  const [tick, setTick] = useState(0)
  const [error, setError] = useState('')
  const [outdated, setOutdated] = useState(false) // otro dispositivo cambió la caja desde que se cargó
  const [barbers, setBarbers] = useState([])
  const [services, setServices] = useState([])
  const [products, setProducts] = useState([])
  const [expenseCategories, setExpenseCategories] = useState([])
  const [typeFilter, setTypeFilter] = useState('all')
  const [methodFilter, setMethodFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [modal, setModal] = useState(null) // 'income' | 'expense' | null
  const [selectedId, setSelectedId] = useState(null) // movimiento abierto en el detalle
  const [confirming, setConfirming] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const preset = RANGES.find((r) => r.value === rangeKey)
  const from = rangeKey === 'custom' ? customFrom : addDays(today, -(preset.days - 1))
  const to = rangeKey === 'custom' ? customTo : today
  const valid = from <= to
  const live = valid && from >= addDays(to, -(LIVE_DAYS - 1))
  const periodKey = `${from}_${to}`

  // Barberos, servicios y artículos: una sola carga por visita (nombres de barbero y conceptos del alta).
  useEffect(() => {
    listBarbers(business.id).then(setBarbers).catch(() => { })
    listServices(business.id).then(setServices).catch(() => { })
    listProducts(business.id).then(setProducts).catch(() => { })
    listExpenseCategories(business.id).then(setExpenseCategories).catch(() => { })
  }, [business.id])

  // Solo se descargan las fechas del período que todavía no se leyeron en esta visita.
  // Cambiar entre períodos ya cubiertos no consume lecturas. (Solo períodos largos: los de hasta 30 días
  // se escuchan en vivo.)
  const missing = useMemo(
    () => (valid && !live ? missingParts(covered, from, to) : []),
    [valid, live, covered, from, to]
  )
  const missingKey = missing.map(([a, b]) => `${a}_${b}`).join('|')
  const loading = live
    ? liveKey !== periodKey && failedKey !== periodKey
    : missing.length > 0 && failedKey !== missingKey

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

  // Período corto: escucha en vivo (1 lectura por movimiento al abrir y 1 por cada cambio de cualquier dispositivo).
  useEffect(() => {
    if (!live) return
    return watchMovementsByRange(
      business.id,
      from,
      to,
      (docs) => {
        setLiveDocs(docs)
        setLiveKey(`${from}_${to}`)
        setError('')
      },
      () => {
        setError('No se pudieron cargar los movimientos.')
        setFailedKey(`${from}_${to}`)
      }
    )
  }, [business.id, live, from, to, tick])

  // Escucha el aviso de cambios (1 lectura por cambio): el botón Actualizar aparece solo si otro dispositivo
  // agregó o eliminó movimientos (en períodos largos).
  useEffect(() => watchCashChanges(business.id, () => setOutdated(true)), [business.id])

  // Descarta lo guardado y vuelve a leer el período actual.
  const refresh = () => {
    setAll([])
    setCovered([])
    setFailedKey(null)
    setError('')
    setOutdated(false)
    setLiveKey(null)
    setTick((t) => t + 1)
  }

  // Barbero = quien hizo el servicio (solo cobros de turnos)
  const barberOf = (m) =>
    m.source === 'appointment' ? m.barberName || barbers.find((b) => b.id === m.barberId)?.name || '' : ''
  // Usuario que registró el movimiento (los anteriores a este dato no lo tienen)
  const authorOf = (m) => (m.createdBy === business.ownerId ? 'Administrador' : (m.createdByName ?? ''))

  const list = useMemo(
    () =>
      valid && !loading ? (live ? liveDocs : all).filter((m) => m.date >= from && m.date <= to) : [],
    [valid, loading, live, liveDocs, all, from, to]
  )

  const stats = useMemo(() => {
    const income = list.filter((m) => m.type === 'income')
    const expense = list.filter((m) => m.type === 'expense')
    const byMethod = Object.fromEntries(
      METHODS.map((m) => [m.value, sum(income.filter((i) => i.method === m.value))])
    )
    // Ingreso estrella: el concepto que más dinero generó en el período.
    const byConcept = {}
    income.forEach((m) => {
      const name = m.category || 'Sin concepto'
      byConcept[name] = byConcept[name] || { name, total: 0, count: 0 }
      byConcept[name].total += m.amount || 0
      byConcept[name].count += 1
    })
    const star =
      Object.values(byConcept).sort(
        (a, b) => b.total - a.total || b.count - a.count || a.name.localeCompare(b.name, 'es')
      )[0] ?? null
    return {
      star,
      income: sum(income),
      incomeCount: income.length,
      expense: sum(expense),
      expenseCount: expense.length,
      byMethod,
    }
  }, [list])
  const net = stats.income - stats.expense

  const rows = useMemo(() => {
    const q = norm(search.trim())
    const ms = (m) => createdOf(m)?.getTime() ?? 0
    return list
      .filter((m) => {
        if (typeFilter !== 'all' && m.type !== typeFilter) return false
        // El medio de pago solo existe en los ingresos: al filtrar por medio se muestran solo ingresos.
        if (methodFilter !== 'all' && typeFilter !== 'expense' && (m.type !== 'income' || m.method !== methodFilter)) return false
        return true
      })
      .filter(
        (m) =>
          !q ||
          norm(`${m.category} ${m.clientName ?? ''} ${barberOf(m)} ${authorOf(m)} ${m.note ?? ''}`).includes(q)
      )
      .sort((a, b) => b.date.localeCompare(a.date) || ms(b) - ms(a))
    // barberOf depende de `barbers`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, typeFilter, methodFilter, search, barbers])

  const whenOf = (m) => {
    const d = createdOf(m)
    // La hora solo se muestra si el movimiento se cargó el mismo día que su fecha
    return d && toDateStr(d) === m.date ? `${dm(m.date)} ${pad(d.getHours())}:${pad(d.getMinutes())}` : dm(m.date)
  }

  // Sale de la lista en vivo: si otro dispositivo lo elimina, el detalle se cierra solo.
  const selected = list.find((m) => m.id === selectedId)

  const onSaved = (movement) => {
    setAll((l) => mergeById(l, [{ ...movement, createdAt: new Date() }]))
    setModal(null)
  }

  const remove = async () => {
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteMovement(business.id, confirming.id, confirming.appointmentId)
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

  const openIncome = () => setModal('income')
  const openExpense = () => setModal('expense')
  const resetLimit = () => setLimit(PAGE)
  const starAmount = stats.star ? formatMoney(stats.star.total) : ''
  const starCount = stats.star ? `${stats.star.count} ${stats.star.count === 1 ? 'vez' : 'veces'}` : ''

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.titleIcon}>
          <Icon name="dollar" size={26} />
        </span>
        <div>
          <h1>Caja</h1>
          <p className={styles.sub}>Ingresos, egresos y movimientos de tu negocio</p>
        </div>
      </header>

      <div className={styles.toolbar}>
        {isMobile ? (
          <Select
            variant="compact"
            icon="calendar"
            label="Período"
            value={rangeKey}
            onChange={pickRange}
            options={RANGES}
            suffix={rangeKey === 'custom' ? '' : shortRange(from, to)}
          />
        ) : (
          <Select variant="toolbar" label="Período" value={rangeKey} onChange={pickRange} options={RANGES} />
        )}
        {rangeKey === 'custom' ? (
          <>
            <DateField label="Desde" value={customFrom} onChange={(d) => { setCustomFrom(d); resetLimit() }} />
            <DateField label="Hasta" value={customTo} onChange={(d) => { setCustomTo(d); resetLimit() }} />
          </>
        ) : (
          !isMobile && (
            <span className={styles.rangeText}>
              {dmy(from)} – {dmy(to)}
            </span>
          )
        )}
      </div>

      {isMobile && (
        <div className={styles.mobileActions}>
          <Button onClick={openExpense}>
            <Icon name="minus" size={17} /> Nuevo egreso
          </Button>
          <Button primary onClick={openIncome}>
            <Icon name="plus" size={17} /> Nuevo ingreso
          </Button>
        </div>
      )}

      {!valid && <div className={styles.error}>La fecha "Desde" es posterior a la fecha "Hasta".</div>}
      {((outdated && !live) || error) && (
        <div className={`${styles.banner} ${error ? styles.error : styles.notice}`}>
          <span>{error || 'Se registraron cambios en la caja desde otro dispositivo.'}</span>
          <Button onClick={refresh} disabled={loading}>
            Actualizar
          </Button>
        </div>
      )}

      {isMobile ? (
        <section className={`${styles.metric} ${styles.balance}`} aria-label="Resumen del período">
          <div className={styles.balanceTop}>
            <span className={styles.metricIcon}>
              <Icon name="wallet" />
            </span>
            <div>
              <span className={styles.metricLabel}>Saldo neto</span>
              <strong className={net > 0 ? styles.positive : net < 0 ? styles.negative : ''}>
                {dash(signed(net))}
              </strong>
            </div>
            {!loading && net !== 0 && (
              <span className={`${styles.badge} ${net > 0 ? styles.badgeUp : styles.badgeDown}`}>
                {net > 0 ? 'Superávit' : 'Déficit'} {PERIOD_WORD[rangeKey]}
              </span>
            )}
          </div>
          <small className={styles.balanceSub}>Ingresos – egresos</small>
          <div className={styles.triple}>
            <div>
              <span className={styles.metricLabel}>
                <Icon name="trendUp" size={14} /> Ingresos
              </span>
              <b className={styles.positive}>{dash(signed(stats.income))}</b>
              <small>{dash(`${stats.incomeCount} ${stats.incomeCount === 1 ? 'cobro' : 'cobros'}`)}</small>
            </div>
            <div>
              <span className={styles.metricLabel}>
                <Icon name="trendDown" size={14} /> Egresos
              </span>
              <b className={styles.negative}>{dash(signed(-stats.expense))}</b>
              <small>{dash(`${stats.expenseCount} ${stats.expenseCount === 1 ? 'gasto' : 'gastos'}`)}</small>
            </div>
            <div>
              <span className={styles.metricLabel}>
                <Icon name="star" size={14} /> Ingreso estrella
              </span>
              <b>{dash(stats.star ? stats.star.name : '—')}</b>
              <small>{dash(stats.star ? `${starAmount} · ${starCount}` : 'Sin ingresos')}</small>
            </div>
          </div>
        </section>
      ) : (
        <section className={styles.metrics} aria-label="Resumen del período">
          <article className={styles.metric}>
            <span className={`${styles.metricIcon} ${styles.green}`}>
              <Icon name="trendUp" />
            </span>
            <div>
              <span className={styles.metricLabel}>Ingresos</span>
              <strong className={stats.income > 0 ? styles.positive : ''}>{dash(signed(stats.income))}</strong>
              <small>{dash(`${stats.incomeCount} ${stats.incomeCount === 1 ? 'ingreso' : 'ingresos'}`)}</small>
            </div>
          </article>
          <article className={styles.metric}>
            <span className={`${styles.metricIcon} ${styles.red}`}>
              <Icon name="trendDown" />
            </span>
            <div>
              <span className={styles.metricLabel}>Egresos</span>
              <strong className={stats.expense > 0 ? styles.negative : ''}>{dash(signed(-stats.expense))}</strong>
              <small>{dash(`${stats.expenseCount} ${stats.expenseCount === 1 ? 'egreso' : 'egresos'}`)}</small>
            </div>
          </article>
          <article className={styles.metric}>
            <span className={styles.metricIcon}>
              <Icon name="dollar" />
            </span>
            <div>
              <span className={styles.metricLabel}>Saldo neto</span>
              <strong className={net > 0 ? styles.positive : net < 0 ? styles.negative : ''}>{dash(signed(net))}</strong>
              <small>Ingresos − egresos</small>
            </div>
          </article>
          <article className={styles.metric}>
            <span className={`${styles.metricIcon} ${styles.orange}`}>
              <Icon name="star" />
            </span>
            <div>
              <span className={styles.metricLabel}>Ingreso estrella</span>
              <strong className={styles.starName}>{dash(stats.star ? stats.star.name : '—')}</strong>
              <small>{dash(stats.star ? `${starAmount} · ${starCount}` : 'Sin ingresos en el período')}</small>
            </div>
          </article>
        </section>
      )}

      <div className={styles.columns}>
        <section className={styles.panel}>
          <div className={`${styles.panelHead} ${styles.movHead}`}>
            <div>
              <h2>Movimientos</h2>
              <p>{loading ? 'Cargando…' : `${rows.length} ${rows.length === 1 ? 'movimiento' : 'movimientos'}`}</p>
            </div>
            {!isMobile && (
              <div className={styles.headActions}>
                <Button primary onClick={openIncome}>
                  <Icon name="plus" size={17} /> Ingreso
                </Button>
                <Button danger onClick={openExpense}>
                  <Icon name="minus" size={17} /> Egreso
                </Button>
              </div>
            )}
          </div>

          <div className={styles.filters}>
            <div className={styles.tabsRow}>
              <SearchBox
                value={search}
                onChange={(v) => {
                  setSearch(v)
                  resetLimit()
                }}
                placeholder="Buscar movimiento…"
                label="Buscar movimiento"
                width={isMobile ? '100%' : '230px'}
                focusWidth={isMobile ? '100%' : '330px'}
              />
              <div className={styles.seg} role="group" aria-label="Tipo de movimiento">
                {TYPE_TABS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    className={typeFilter === f.value ? styles.on : ''}
                    aria-pressed={typeFilter === f.value}
                    onClick={() => {
                      setTypeFilter(f.value)
                      resetLimit()
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {typeFilter !== 'expense' && (
                <Select
                  variant="compact"
                  icon="filter"
                  prefix="Medio: "
                  align="right"
                  label="Medio de pago"
                  value={methodFilter}
                  onChange={(v) => {
                    setMethodFilter(v)
                    resetLimit()
                  }}
                  options={METHOD_FILTER}
                />
              )}
            </div>
          </div>

          <div className={`${styles.row} ${styles.thead}`} aria-hidden="true">
            <span />
            <span>Concepto</span>
            <span className={styles.headCells}>
              <span>Cliente</span>
              <span>Barbero</span>
              <span>Cargó</span>
              <span>Fecha</span>
              <span>Medio</span>
            </span>
            <span className={styles.right}>Monto</span>

          </div>

          {loading ? (
            <p className={styles.empty}>Cargando movimientos…</p>
          ) : rows.length === 0 ? (
            <p className={styles.empty}>No hay movimientos para mostrar en este período.</p>
          ) : (
            rows.slice(0, limit).map((m) => {
              const income = m.type === 'income'
              return (
                <button type="button" className={styles.row} key={m.id} onClick={() => setSelectedId(m.id)}>
                  <span className={`${styles.ico} ${income ? styles.up : styles.down}`}>
                    {income ? '+' : '−'}
                  </span>
                  <span className={styles.concept}>
                    <strong>{m.category || 'Sin concepto'}</strong>
                    {m.note && !isMobile && <small>{m.note}</small>}
                  </span>
                  <span className={styles.cells}>
                    {isMobile ? (
                      <span>{[income && m.clientName, whenOf(m)].filter(Boolean).join(' · ')}</span>
                    ) : (
                      <>
                        <span>{(income && m.clientName) || '—'}</span>
                        <span>{barberOf(m) || '—'}</span>
                        <span>{authorOf(m) || '—'}</span>
                        <span>{whenOf(m)}</span>
                        <span>{(income && METHOD_LABEL[m.method]) || '—'}</span>
                      </>
                    )}
                  </span>
                  <strong className={`${styles.amount} ${income ? styles.positive : styles.negative}`}>
                    {income ? '+' : '-'}
                    {formatMoney(m.amount || 0)}
                  </strong>
                </button>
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
                <span className={styles.distName}>
                  {!isMobile && <Icon name={m.icon} size={16} />}
                  {m.label}
                </span>
                <b>{dash(`${formatMoney(value)} (${pct}%)`)}</b>
                <div className={styles.bar}>
                  <i style={{ width: `${loading ? 0 : pct}%` }} />
                </div>
              </div>
            )
          })}
        </aside>
      </div>

      {modal && (
        <Modal
          title={modal === 'income' ? 'Nuevo ingreso' : 'Nuevo egreso'}
          icon={modal === 'income' ? 'trendUp' : 'trendDown'}
          badge
          sheet
          onClose={() => setModal(null)}
        >
          <QuickMovement
            initialType={modal}
            onTypeChange={setModal}
            services={services}
            products={products}
            showDate
            expenseCategories={expenseCategories}
            onSaved={onSaved}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}

      {selected && (
        <Modal
          title={selected.type === 'income' ? 'Ingreso' : 'Egreso'}
          icon={selected.type === 'income' ? 'trendUp' : 'trendDown'}
          badge
          sheet
          onClose={() => setSelectedId(null)}
        >
          <MovementDetail
            movement={selected}
            barber={barberOf(selected)}
            author={authorOf(selected)}
            date={whenOf(selected).replace(dm(selected.date), dmy(selected.date))}
            onDelete={() => {
              setSelectedId(null)
              setDeleteError('')
              setConfirming(selected)
            }}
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