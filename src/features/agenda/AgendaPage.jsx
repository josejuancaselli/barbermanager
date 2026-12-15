import { useEffect, useState } from 'react'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import { useBusiness } from '../../context/BusinessContext'
import { listBarbers } from '../barbers/api'
import { deleteAppointment, listByRange } from './api'
import { addDays, dayLabel, rangeLabel, toDateStr, weekStart } from './time'
import AppointmentDetail from './components/AppointmentDetail'
import AppointmentForm from './components/AppointmentForm'
import DayGrid from './components/DayGrid'
import WeekGrid from './components/WeekGrid'
import styles from './AgendaPage.module.css'

const RANGE_START = 8
const RANGE_END = 22

const defaultStart = (date) => {
  const now = new Date()
  if (date !== toDateStr(now)) return 9 * 60
  const next = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15
  return Math.min(Math.max(next, RANGE_START * 60), RANGE_END * 60 - 30)
}

export default function AgendaPage() {
  const { business } = useBusiness()
  const [date, setDate] = useState(() => toDateStr(new Date()))
  const [view, setView] = useState('day')
  const [barber, setBarber] = useState('all')
  const [barbers, setBarbers] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [slot, setSlot] = useState(null)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(false)
  const [tick, setTick] = useState(0)

  const week = view === 'week'
  const from = week ? weekStart(date) : date
  const to = week ? addDays(from, 6) : date
  const today = toDateStr(new Date())
  const isCurrent = week ? weekStart(today) === from : date === today

  useEffect(() => {
    listBarbers(business.id).then(setBarbers)
  }, [business.id])

  useEffect(() => {
    let off = false
    setLoading(true)
    listByRange(business.id, from, to).then((r) => {
      if (!off) {
        setItems(r)
        setLoading(false)
      }
    })
    return () => {
      off = true
    }
  }, [business.id, from, to, tick])

  const activeBarbers = barbers.filter((b) => b.active)
  const multi = activeBarbers.length > 1
  const colorOf = (id) => barbers.find((b) => b.id === id)?.color

  const visible = items.filter((i) => barber === 'all' || i.barberId === barber)

  let columns = [{ id: null }]
  if (multi) {
    const shown =
      barber === 'all'
        ? barbers.filter((b) => b.active || visible.some((i) => i.barberId === b.id))
        : barbers.filter((b) => b.id === barber)
    columns = shown.map((b) => ({ id: b.id, name: b.name, color: b.color }))
    if (barber === 'all' && visible.some((i) => !i.barberId)) {
      columns.push({ id: null, name: 'Sin asignar', color: '#9a98b3' })
    }
  }

  const refresh = () => setTick((t) => t + 1)

  const closeSelected = () => {
    setSelected(null)
    setEditing(false)
  }

  const onSaved = (savedDate) => {
    setSlot(null)
    closeSelected()
    setDate(savedDate)
    refresh()
  }


  const remove = async (a) => {
    await deleteAppointment(business.id, a.id)
    setSelected(null)
    refresh()
  }

  const step = week ? 7 : 1

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Agenda</h1>

      <div className={styles.bar}>
        <div className={styles.left}>
          <div className={styles.nav}>
            <button
              className={`${styles.ctl} ${styles.arrow}`}
              onClick={() => setDate(addDays(date, -step))}
              aria-label="Anterior"
            >
              <Icon name="chevronLeft" size={18} />
            </button>
            <span className={styles.label}>{week ? rangeLabel(from, to) : dayLabel(date)}</span>
            <button
              className={`${styles.ctl} ${styles.arrow}`}
              onClick={() => setDate(addDays(date, step))}
              aria-label="Siguiente"
            >
              <Icon name="chevronRight" size={18} />
            </button>
          </div>
          <button
            className={`${styles.ctl} ${isCurrent ? styles.hoyOn : ''}`}
            onClick={() => setDate(toDateStr(new Date()))}
          >
            Hoy
          </button>
          {multi && (
            <label className={styles.filter}>
              Barbero:
              <select value={barber} onChange={(e) => setBarber(e.target.value)}>
                <option value="all">Todos</option>
                {activeBarbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {multi && (
          <div className={styles.chipsRow} role="group" aria-label="Barbero">
            <button className={barber === 'all' ? styles.on : ''} onClick={() => setBarber('all')}>
              Todos
            </button>
            {activeBarbers.map((b) => (
              <button
                key={b.id}
                style={{ '--bc': b.color }}
                className={barber === b.id ? styles.on : ''}
                onClick={() => setBarber(b.id)}
              >
                <i />
                {b.name}
              </button>
            ))}
          </div>
        )}

        <div className={styles.actions}>
          <div className={styles.seg}>
            <button className={!week ? styles.on : ''} onClick={() => setView('day')}>
              Día
            </button>
            <button className={week ? styles.on : ''} onClick={() => setView('week')}>
              Semana
            </button>
          </div>
          <button
            className={`${styles.ctl} ${styles.primary} ${styles.newBtn}`}
            aria-label="Nuevo turno"
            onClick={() => setSlot({ startMin: defaultStart(date) })}
          >
            <Icon name="plus" size={20} />
            <span className={styles.newTxt}>Nuevo turno</span>
          </button>
        </div>
      </div>

      {week ? (
        <WeekGrid
          start={from}
          items={visible}
          barbers={barbers}
          loading={loading}
          onDay={(d) => {
            setDate(d)
            setView('day')
          }}
          onSelect={setSelected}
        />
      ) : (
        <DayGrid
          date={date}
          items={visible}
          loading={loading}
          rangeStart={RANGE_START}
          rangeEnd={RANGE_END}
          columns={columns}
          colorOf={colorOf}
          onSlot={(startMin, barberId) => setSlot({ startMin, barberId })}
          onSelect={setSelected}
        />
      )}

      {slot && (
        <Modal title="Crear turno" icon="calendarPlus" wide onClose={() => setSlot(null)}>
          <AppointmentForm
            date={date}
            startMin={slot.startMin}
            barbers={activeBarbers}
            barberId={slot.barberId}
            onSaved={onSaved}
            onCancel={() => setSlot(null)}
          />
        </Modal>
      )}

      {selected && !editing && (
        <Modal title="Turno" onClose={closeSelected}>
          <AppointmentDetail
            appointment={selected}
            color={colorOf(selected.barberId)}
            onEdit={() => setEditing(true)}
            
            onDelete={() => remove(selected)}
          />
        </Modal>
      )}

      {selected && editing && (
        <Modal title="Editar turno" icon="calendar" wide onClose={closeSelected}>
          <AppointmentForm
            appointment={selected}
            barbers={barbers.filter((b) => b.active || b.id === selected.barberId)}
            onSaved={onSaved}
            onCancel={() => setEditing(false)}
          />
        </Modal>
      )}
    </div>
  )
}