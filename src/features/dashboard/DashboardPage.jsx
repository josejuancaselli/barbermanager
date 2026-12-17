import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import { useBusiness } from '../../context/BusinessContext'
import { listBarbers } from '../barbers/api'
import { listByDate } from '../agenda/api'
import { fmtTime, toDateStr } from '../agenda/time'
import { DEFAULT_HOURS, getHours } from '../settings/api'
import { formatMoney } from '../../utils/format'
import AppointmentForm from '../agenda/components/AppointmentForm'
import ExpressForm from '../agenda/components/ExpressForm'
import styles from './DashboardPage.module.css'

const dateLabel = (date) =>
  new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date)

const getStartMin = (hours) => {
  const now = new Date()
  const next = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15
  return Math.min(Math.max(next, hours.open), hours.close - 30)
}

export default function DashboardPage() {
  const { business } = useBusiness()
  const [items, setItems] = useState([])
  const [barbers, setBarbers] = useState([])
  const [hours, setHours] = useState(DEFAULT_HOURS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [modal, setModal] = useState(null)

  const today = toDateStr(new Date())
  const now = new Date().getHours() * 60 + new Date().getMinutes()
  const activeBarbers = barbers.filter((barber) => barber.active)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [appointments, barberList, businessHours] = await Promise.all([
        listByDate(business.id, today),
        listBarbers(business.id),
        getHours(business.id),
      ])
      setItems(appointments)
      setBarbers(barberList)
      setHours(businessHours)
    } catch {
      setError('No se pudo cargar la actividad de hoy. Actualizá la página para intentar nuevamente.')
    } finally {
      setLoading(false)
    }
  }, [business.id, today, refreshKey])

  useEffect(() => {
    load()
  }, [load])

  const stats = useMemo(() => {
    const completed = items.filter((item) => item.status === 'completed')
    const inProgress = items.filter(
      (item) => item.status !== 'completed' && item.startMin <= now && now < item.endMin
    )
    const pendingPayment = completed.filter((item) => item.paymentStatus === 'pending')
    const upcoming = items.filter(
      (item) => item.status !== 'completed' && item.startMin > now
    )
    return { completed, inProgress, pendingPayment, upcoming }
  }, [items, now])

  const refresh = () => {
    setModal(null)
    setRefreshKey((value) => value + 1)
  }

  const openSchedule = () => setModal('schedule')
  const openExpress = () => setModal('express')

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>CENTRO DE OPERACIONES</p>
          <h1>Inicio</h1>
          <p className={styles.date}>{dateLabel(new Date())}</p>
        </div>
        <div className={styles.headerActions}>
          <Button onClick={openSchedule}>
            <Icon name="calendarPlus" size={17} />
            Agendar turno
          </Button>
          <Button primary onClick={openExpress}>
            <Icon name="bolt" size={17} />
            Atención espontánea
          </Button>
        </div>
      </header>

      {error && <div className={styles.error}>{error}</div>}

      <section className={styles.metrics} aria-label="Resumen de hoy">
        <article className={styles.metric}>
          <span className={styles.metricIcon}><Icon name="calendar" /></span>
          <div><span className={styles.metricLabel}>Turnos de hoy</span><strong>{loading ? '—' : items.length}</strong></div>
        </article>
        <article className={styles.metric}>
          <span className={`${styles.metricIcon} ${styles.green}`}><Icon name="trophy" /></span>
          <div><span className={styles.metricLabel}>Completados</span><strong>{loading ? '—' : stats.completed.length}</strong></div>
        </article>
        <article className={styles.metric}>
          <span className={`${styles.metricIcon} ${styles.orange}`}><Icon name="clock" /></span>
          <div><span className={styles.metricLabel}>En curso</span><strong>{loading ? '—' : stats.inProgress.length}</strong></div>
        </article>
        <article className={styles.metric}>
          <span className={`${styles.metricIcon} ${styles.pink}`}><Icon name="dollar" /></span>
          <div><span className={styles.metricLabel}>Pendientes de cobro</span><strong>{loading ? '—' : stats.pendingPayment.length}</strong></div>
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
              <p>Cuando registres un turno o una atención, aparecerá acá.</p>
              <Button primary onClick={openSchedule}>Agendar primer turno</Button>
            </div>
          ) : (
            <div className={styles.activityList}>
              {items.map((item) => {
                const completed = item.status === 'completed'
                const current = !completed && item.startMin <= now && now < item.endMin
                return (
                  <article className={styles.activity} key={item.id}>
                    <div className={styles.time}>{fmtTime(item.startMin)}<span>{fmtTime(item.endMin)}</span></div>
                    <div className={styles.activityMain}>
                      <strong>{item.clientName || 'Atención espontánea'}</strong>
                      <span>{item.serviceName || 'Servicio sin especificar'}{item.barberName ? ` · ${item.barberName}` : ''}</span>
                    </div>
                    <div className={styles.activityAside}>
                      <strong>{formatMoney(item.price || 0)}</strong>
                      <span className={`${styles.status} ${completed ? styles.statusDone : current ? styles.statusCurrent : styles.statusScheduled}`}>
                        {completed ? 'Completado' : current ? 'En curso' : 'Agendado'}
                      </span>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <aside className={styles.sideColumn}>
          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <div><h2>Pendientes de cobro</h2><p>Atenciones completadas sin pago registrado</p></div>
              <Link to="/caja" className={styles.textLink}>Caja <Icon name="chevronRight" size={16} /></Link>
            </div>
            {loading ? <p className={styles.empty}>Cargando…</p> : stats.pendingPayment.length === 0 ? (
              <p className={styles.empty}>No hay atenciones pendientes de cobro registradas.</p>
            ) : (
              <div className={styles.compactList}>
                {stats.pendingPayment.map((item) => (
                  <div className={styles.compactItem} key={item.id}>
                    <div><strong>{item.clientName || 'Atención espontánea'}</strong><span>{item.serviceName || 'Servicio'}</span></div>
                    <b>{formatMoney(item.price || 0)}</b>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <div><h2>Próximos turnos</h2><p>Lo que queda de la jornada</p></div>
            </div>
            {loading ? <p className={styles.empty}>Cargando…</p> : stats.upcoming.length === 0 ? (
              <p className={styles.empty}>No hay más turnos pendientes para hoy.</p>
            ) : (
              <div className={styles.compactList}>
                {stats.upcoming.slice(0, 4).map((item) => (
                  <div className={styles.compactItem} key={item.id}>
                    <div><strong>{item.clientName || 'Atención espontánea'}</strong><span>{fmtTime(item.startMin)} · {item.serviceName || 'Servicio'}</span></div>
                    <span className={styles.upcomingDot} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>

      <section className={styles.quickActions}>
        <div><h2>Acciones rápidas</h2><p>Accedé a las tareas habituales</p></div>
        <button onClick={openExpress}><Icon name="bolt" /><span><strong>Registrar atención</strong><small>Cargar un corte al paso</small></span><Icon name="chevronRight" size={18} /></button>
        <button onClick={openSchedule}><Icon name="calendarPlus" /><span><strong>Agendar turno</strong><small>Reservar un horario</small></span><Icon name="chevronRight" size={18} /></button>
        <Link to="/clientes"><Icon name="users" /><span><strong>Clientes</strong><small>Consultar clientes</small></span><Icon name="chevronRight" size={18} /></Link>
        <Link to="/caja"><Icon name="dollar" /><span><strong>Ir a Caja</strong><small>Consultar movimientos</small></span><Icon name="chevronRight" size={18} /></Link>
      </section>

      {modal === 'schedule' && (
        <Modal title="Agendar turno" icon="calendarPlus" wide onClose={() => setModal(null)}>
          <AppointmentForm
            date={today}
            startMin={getStartMin(hours)}
            barbers={activeBarbers}
            barberId={activeBarbers[0]?.id ?? null}
            hours={hours}
            onSaved={refresh}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}

      {modal === 'express' && (
        <Modal title="Atención espontánea" icon="bolt" sheet onClose={() => setModal(null)}>
          <ExpressForm
            barbers={activeBarbers}
            barberId={activeBarbers[0]?.id ?? null}
            onSaved={refresh}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
    </div>
  )
}
