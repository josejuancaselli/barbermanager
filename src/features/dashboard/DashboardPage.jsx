import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { useBusiness } from '../../context/BusinessContext'
import { listBarbers } from '../barbers/api'
import {
  cancelAppointment,
  expireScheduled,
  listByDate,
  listInProgress,
  startAppointment,
} from '../agenda/api'
import { STATUS_LABEL, normalizeStatus } from '../agenda/status'
import { addDays, fmtTime, toDateStr } from '../agenda/time'
import AppointmentForm from '../agenda/components/AppointmentForm'
import ExpressForm from '../agenda/components/ExpressForm'
import { chargeAppointment, listMovementsByDate } from '../cash/api'
import ChargeForm from '../cash/components/ChargeForm'
import QuickMovement from '../cash/components/QuickMovement'
import { listExpenseCategories } from '../expenses/api'
import { listProducts } from '../products/api'
import { DEFAULT_HOURS, getHours } from '../settings/api'
import { formatMoney } from '../../utils/format'
import StaleCard from './components/StaleCard'
import TurnoCard from './components/TurnoCard'
import styles from './DashboardPage.module.css'

const dateLabel = (date) =>
  new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date)

const minutesNow = () => {
  const n = new Date()
  return n.getHours() * 60 + n.getMinutes()
}

// Balance con signo delante del $: +$12.000 / -$3.000 / $0
const signedMoney = (n) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${formatMoney(Math.abs(n))}`

// Días hacia atrás que se revisan para cancelar turnos agendados que nunca se iniciaron.
const SWEEP_DAYS = 14

const STATUS_CLASS = {
  scheduled: 'statusScheduled',
  in_progress: 'statusCurrent',
  completed: 'statusDone',
  cancelled: 'statusCancelled',
}

export default function DashboardPage() {
  const { business } = useBusiness()
  const [items, setItems] = useState([])
  const [movements, setMovements] = useState([])
  const [stale, setStale] = useState([]) // turnos en curso de días anteriores sin cobrar
  const [barbers, setBarbers] = useState([])
  const [hours, setHours] = useState(DEFAULT_HOURS)
  const [products, setProducts] = useState([]) // artículos de "Otros" (conceptos de ingreso)
  const [expenseCategories, setExpenseCategories] = useState([]) // conceptos de egreso (Configuración)
  const [loaded, setLoaded] = useState(null)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [modal, setModal] = useState(null) // 'express' | 'movement' | null
  const [charging, setCharging] = useState(null) // turno que se está cobrando
  const [editing, setEditing] = useState(null) // turno que se está editando
  const [closing, setClosing] = useState(null) // turno vencido que se está cerrando (cobrar o cancelar)
  const [busyId, setBusyId] = useState(null)
  const [nowMin, setNowMin] = useState(minutesNow)

  const today = toDateStr(new Date())
  const activeBarbers = barbers.filter((barber) => barber.active)
  const colorOf = (id) => barbers.find((b) => b.id === id)?.color

  useEffect(() => {
    const id = setInterval(() => setNowMin(minutesNow()), 60000)
    return () => clearInterval(id)
  }, [])

  // Barberos, horario laboral y artículos de "Otros": una sola carga por visita (no se vuelven a leer
  // al refrescar). Si fallan los artículos, Inicio sigue andando sin ellos.
  useEffect(() => {
    Promise.all([
      listBarbers(business.id),
      getHours(business.id),
      listProducts(business.id).catch(() => []),
      listExpenseCategories(business.id).catch(() => []),
    ])
      .then(([list, businessHours, items, categories]) => {
        setBarbers(list)
        setHours(businessHours)
        setProducts(items)
        setExpenseCategories(categories)
      })
      .catch(() => setError('No se pudieron cargar los barberos. Actualizá la página.'))
  }, [business.id])

  // Una vez por día y por dispositivo: cancela los turnos agendados de días anteriores que nunca se
  // iniciaron (desde la última revisión, hasta SWEEP_DAYS atrás).
  useEffect(() => {
    const storeKey = `bm:swept:${business.id}`
    let last = ''
    try {
      last = localStorage.getItem(storeKey) || ''
    } catch {
      // sin almacenamiento: se revisa en cada carga
    }
    if (last === today) return
    const oldest = addDays(today, -SWEEP_DAYS)
    expireScheduled(business.id, last > oldest ? last : oldest, addDays(today, -1))
      .then(() => {
        try {
          localStorage.setItem(storeKey, today)
        } catch {
          // sin almacenamiento: se revisa en cada carga
        }
      })
      .catch(() => {
        // se reintenta en la próxima carga
      })
  }, [business.id, today])

  // Cargando = todavía no llegó la respuesta de esta carga (mismo patrón que AgendaPage).
  const key = `${business.id}|${today}|${refreshKey}`
  const loading = loaded !== key

  useEffect(() => {
    let off = false
    Promise.all([
      listByDate(business.id, today),
      listMovementsByDate(business.id, today),
      listInProgress(business.id),
    ])
      .then(([appointments, moves, running]) => {
        if (off) return
        setItems(appointments)
        setMovements(moves)
        setStale(
          running
            .filter((a) => a.date < today)
            .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
        )
        setError('')
        setLoaded(key)
      })
      .catch(() => {
        if (off) return
        setError('No se pudo cargar la actividad de hoy. Actualizá la página para intentar nuevamente.')
        setLoaded(key)
      })
    return () => {
      off = true
    }
  }, [business.id, today, key])

  const stats = useMemo(() => {
    const live = items.filter((i) => normalizeStatus(i.status) !== 'cancelled')
    return {
      total: live.length,
      completed: live.filter((i) => normalizeStatus(i.status) === 'completed').length,
      // Balance del día: ingresos menos egresos
      balance: movements.reduce(
        (sum, m) => sum + (m.type === 'expense' ? -(m.amount || 0) : m.amount || 0),
        0
      ),
    }
  }, [items, movements])

  // Ahora: turnos en curso o cuya hora es esta, mientras no hayan terminado (puede haber uno por barbero).
  // Próximo: el único turno pendiente más cercano, que todavía no es su hora.
  // Vencidos: turnos abiertos (agendados o en curso) cuya hora de fin ya pasó; hay que cobrarlos o cancelarlos.
  // Con logins por barbero, el filtro por barbero se agrega acá.
  const { current, next, expired } = useMemo(() => {
    const open = items.filter((i) => ['scheduled', 'in_progress'].includes(normalizeStatus(i.status)))
    const isExpired = (i) => i.endMin <= nowMin
    const isCurrent = (i) =>
      !isExpired(i) && (normalizeStatus(i.status) === 'in_progress' || i.startMin <= nowMin)
    const byStart = (a, b) => a.startMin - b.startMin
    return {
      current: open.filter(isCurrent).sort(byStart),
      next: open.filter((i) => !isExpired(i) && !isCurrent(i) && i.startMin > nowMin).sort(byStart)[0] ?? null,
      expired: open.filter(isExpired).sort(byStart),
    }
  }, [items, nowMin])

  // Sin cerrar: los vencidos de hoy más los en curso de días anteriores.
  const unclosed = useMemo(() => [...stale, ...expired], [stale, expired])
  const expiredIds = useMemo(() => new Set(expired.map((i) => i.id)), [expired])

  const patchItem = (id, data) =>
    setItems((list) => list.map((i) => (i.id === id ? { ...i, ...data } : i)))

  const run = async (id, fn) => {
    setBusyId(id)
    setError('')
    try {
      await fn()
    } catch {
      setError('No se pudo completar la acción. Probá de nuevo.')
    } finally {
      setBusyId(null)
    }
  }

  const start = (a) =>
    run(a.id, async () => {
      await startAppointment(business.id, a.id)
      patchItem(a.id, { status: 'in_progress' })
    })

  const cancel = (a) =>
    run(a.id, async () => {
      await cancelAppointment(business.id, a.id)
      patchItem(a.id, { status: 'cancelled' })
      setStale((list) => list.filter((i) => i.id !== a.id))
    })

  // Si falla, ChargeForm muestra el error y el modal sigue abierto.
  const charge = async ({ amount, method }) => {
    const { movement, endMin } = await chargeAppointment(business.id, charging, { amount, method })
    patchItem(charging.id, {
      status: 'completed',
      paymentStatus: 'paid',
      paidAmount: amount,
      paymentMethod: method,
      endMin,
    })
    setStale((list) => list.filter((i) => i.id !== charging.id))
    setMovements((list) => [...list, movement])
    setCharging(null)
  }

  const refresh = () => {
    setModal(null)
    setRefreshKey((value) => value + 1)
  }

  const openExpress = () => setModal('express')
  const openMovement = () => setModal('movement')

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>CENTRO DE OPERACIONES</p>
          <h1>Inicio</h1>
          <p className={styles.date}>{dateLabel(new Date())}</p>
        </div>
        <div className={styles.headerActions}>
          <Button primary onClick={openExpress}>
            <Icon name="bolt" size={17} />
            Turno express
          </Button>
        </div>
      </header>

      {error && <div className={styles.error}>{error}</div>}

      <section className={styles.metrics} aria-label="Resumen de hoy">
        <article className={styles.metric}>
          <span className={styles.metricIcon}><Icon name="calendar" /></span>
          <div><span className={styles.metricLabel}>Turnos de hoy</span><strong>{loading ? '—' : stats.total}</strong></div>
        </article>
        <article className={styles.metric}>
          <span className={`${styles.metricIcon} ${styles.green}`}><Icon name="trophy" /></span>
          <div><span className={styles.metricLabel}>Completados</span><strong>{loading ? '—' : stats.completed}</strong></div>
        </article>
        <article className={styles.metric}>
          <span className={`${styles.metricIcon} ${styles.orange}`}><Icon name="clock" /></span>
          <div><span className={styles.metricLabel}>Sin cobrar</span><strong>{loading ? '—' : unclosed.length}</strong></div>
        </article>
        <article className={styles.metric}>
          <span className={`${styles.metricIcon} ${styles.pink}`}><Icon name="dollar" /></span>
          <div>
            <span className={styles.metricLabel}>Balance del día</span>
            <strong className={stats.balance > 0 ? styles.positive : stats.balance < 0 ? styles.negative : ''}>
              {loading ? '—' : signedMoney(stats.balance)}
            </strong>
          </div>
        </article>
      </section>

      <div className={styles.columns}>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2>Actividad del día</h2>
              <p>Turnos y atenciones registrados para hoy</p>
            </div>
            <Link to="/agenda" className={styles.textLink}>Ver agenda <Icon name="chevronRight" size={16} /></Link>
          </div>

          {loading ? (
            <p className={styles.empty}>Cargando actividad…</p>
          ) : items.length === 0 ? (
            <div className={styles.emptyState}>
              <span><Icon name="calendar" size={24} /></span>
              <strong>La jornada todavía está libre</strong>
              <p>Cuando registres un turno o un turno express, aparecerá acá.</p>
              <Button primary onClick={openExpress}>Turno express</Button>
            </div>
          ) : (
            <div className={styles.activityList}>
              {items.map((item) => {
                const status = normalizeStatus(item.status)
                return (
                  <article
                    className={`${styles.activity} ${status === 'cancelled' ? styles.cancelled : ''}`}
                    key={item.id}
                  >
                    <div className={styles.time}>{fmtTime(item.startMin)}<span>{fmtTime(item.endMin)}</span></div>
                    <div className={styles.activityMain}>
                      <strong>{item.clientName || (item.type === 'express' ? 'Turno express' : 'Sin nombre')}</strong>
                      <span>{item.serviceName || 'Servicio sin especificar'}{item.barberName ? ` · ${item.barberName}` : ''}</span>
                    </div>
                    <div className={styles.activityAside}>
                      <strong>{formatMoney(status === 'completed' ? item.paidAmount || 0 : item.price || 0)}</strong>
                      {expiredIds.has(item.id) ? (
                        <>
                          <span className={`${styles.status} ${styles.statusUnclosed}`}>Sin cerrar</span>
                          <button
                            type="button"
                            className={styles.closeBtn}
                            disabled={busyId === item.id}
                            onClick={() => setClosing(item)}
                          >
                            Cerrar
                          </button>
                        </>
                      ) : (
                        <span className={`${styles.status} ${styles[STATUS_CLASS[status]]}`}>
                          {STATUS_LABEL[status]}
                        </span>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <aside className={styles.sideColumn}>
          {!loading && unclosed.length > 0 && (
            <StaleCard
              items={unclosed}
              today={today}
              busyId={busyId}
              onCharge={(a) => setCharging(a)}
              onCancel={cancel}
            />
          )}
          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <div><h2>Turnos</h2><p>Turno actual y próximo</p></div>
              <Link to="/agenda" className={styles.textLink}>Agenda <Icon name="chevronRight" size={16} /></Link>
            </div>
            {loading ? (
              <p className={styles.empty}>Cargando…</p>
            ) : (
              <>
                <div className={styles.slot}>
                  <h3 className={styles.slotTitle}>Ahora</h3>
                  {current.length === 0 ? (
                    <p className={styles.noTurn}>Sin turnos en este momento</p>
                  ) : (
                    current.map((item) => (
                      <TurnoCard
                        key={item.id}
                        mode="now"
                        appointment={item}
                        color={colorOf(item.barberId)}
                        busy={busyId === item.id}
                        onStart={() => start(item)}
                        onCharge={() => setCharging(item)}
                        onCancel={() => cancel(item)}
                      />
                    ))
                  )}
                </div>
                <div className={styles.slot}>
                  <h3 className={styles.slotTitle}>Próximo turno</h3>
                  {next ? (
                    <TurnoCard
                      key={next.id}
                      mode="next"
                      appointment={next}
                      color={colorOf(next.barberId)}
                      busy={busyId === next.id}
                      onCancel={() => cancel(next)}
                      onEdit={() => setEditing(next)}
                    />
                  ) : (
                    <p className={styles.noTurn}>No hay más turnos para hoy</p>
                  )}
                </div>
              </>
            )}
          </section>
        </aside>
      </div>

      <section className={styles.quickActions}>
        <div><h2>Acciones rápidas</h2><p>Accedé a las tareas habituales</p></div>
        <Link to="/clientes"><Icon name="users" /><span><strong>Consultar clientes</strong><small>Buscar y ver clientes</small></span><Icon name="chevronRight" size={18} /></Link>
        <Link to="/caja"><Icon name="dollar" /><span><strong>Consultar caja</strong><small>Ver movimientos</small></span><Icon name="chevronRight" size={18} /></Link>
        <Link to="/agenda"><Icon name="calendar" /><span><strong>Ir a la agenda</strong><small>Turnos y horarios</small></span><Icon name="chevronRight" size={18} /></Link>
        <button type="button" onClick={openMovement}><Icon name="plus" /><span><strong>Ingreso o egreso</strong><small>Registrar un movimiento</small></span><Icon name="chevronRight" size={18} /></button>
      </section>

      {modal === 'express' && (
        <Modal title="Turno express" icon="bolt" sheet onClose={() => setModal(null)}>
          <ExpressForm
            barbers={activeBarbers}
            barberId={activeBarbers[0]?.id ?? null}
            onSaved={refresh}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}

      {modal === 'movement' && (
        <Modal title="Movimiento rápido" icon="dollar" sheet onClose={() => setModal(null)}>
          <QuickMovement
            products={products}
            expenseCategories={expenseCategories}
            onSaved={(movement) => {
              setMovements((list) => [...list, movement])
              setModal(null)
            }}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}

      {editing && (
        <Modal title="Editar turno" icon="calendar" wide onClose={() => setEditing(null)}>
          <AppointmentForm
            appointment={editing}
            barbers={barbers.filter((b) => b.active || b.id === editing.barberId)}
            hours={hours}
            onSaved={() => {
              setEditing(null)
              refresh()
            }}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}

      {closing && (
        <Modal title="Cerrar turno" icon="clock" sheet onClose={() => setClosing(null)}>
          <p className={styles.closeText}>
            <b>{closing.clientName || (closing.type === 'express' ? 'Turno express' : 'Sin nombre')}</b>
            {' · '}
            {closing.serviceName || 'Sin servicio'} · {formatMoney(closing.price || 0)} ({fmtTime(closing.startMin)} a{' '}
            {fmtTime(closing.endMin)}). ¿Qué pasó con este turno?
          </p>
          <div className={styles.closeActions}>
            <Button
              danger
              onClick={() => {
                const a = closing
                setClosing(null)
                cancel(a)
              }}
            >
              Cancelar turno
            </Button>
            <Button
              primary
              onClick={() => {
                const a = closing
                setClosing(null)
                setCharging(a)
              }}
            >
              <Icon name="dollar" size={16} />
              Cobrar
            </Button>
          </div>
        </Modal>
      )}

      {charging && (
        <Modal title="Cobrar turno" icon="dollar" sheet onClose={() => setCharging(null)}>
          <ChargeForm
            appointment={charging}
            onCharge={charge}
            onCancel={() => setCharging(null)}
          />
        </Modal>
      )}
    </div>
  )
}