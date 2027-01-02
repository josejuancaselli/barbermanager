import { useEffect, useState } from 'react'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import { useBusiness } from '../../context/BusinessContext'
import { listBarbers } from '../barbers/api'
import { birthdaysOn } from '../clients/birthdays'
import { useClients } from '../clients/ClientsContext'
import { DEFAULT_HOURS, DAY_NAMES, dayIndex, getHours, isOpenOn } from '../settings/api'
import { chargeAppointment, deleteAppointmentWithCharge } from '../cash/api'
import ChargeForm from '../cash/components/ChargeForm'
import { startAppointment, watchByRange } from './api'
import { addDays, dayLabel, rangeLabel, toDateStr, weekStart } from './time'
import AppointmentDetail from './components/AppointmentDetail'
import AppointmentForm from './components/AppointmentForm'
import DayGrid from './components/DayGrid'
import ExpressForm from './components/ExpressForm'
import NewChooser from './components/NewChooser'
import WeekGrid from './components/WeekGrid'
import styles from './AgendaPage.module.css'

const MOBILE = '(max-width: 720px)' // mismo corte que AgendaPage.module.css

const defaultStart = (date, { open, close }) => {
  const now = new Date()
  if (date !== toDateStr(now)) return open
  const next = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15
  return Math.min(Math.max(next, open), close - 30)
}

export default function AgendaPage() {
  const { business } = useBusiness()
  const { clients } = useClients()
  const [date, setDate] = useState(() => toDateStr(new Date()))
  const [view, setView] = useState('day')
  const [barber, setBarber] = useState('all') // filtro de escritorio
  const [mobileBarber, setMobileBarber] = useState(null) // barbero elegido en celular
  const [barbers, setBarbers] = useState([])
  const [hours, setHours] = useState(DEFAULT_HOURS)
  const [items, setItems] = useState([])
  const [loaded, setLoaded] = useState(null)
  const [slot, setSlot] = useState(null)
  const [express, setExpress] = useState(false)
  const [chooser, setChooser] = useState(false)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(false)
  const [charging, setCharging] = useState(null) // turno que se está cobrando
  const [mobile, setMobile] = useState(() => window.matchMedia(MOBILE).matches)

  const week = view === 'week'
  const from = week ? weekStart(date) : date
  const to = week ? addDays(from, 6) : date
  const today = toDateStr(new Date())
  const isCurrent = week ? weekStart(today) === from : date === today

  useEffect(() => {
    const mq = window.matchMedia(MOBILE)
    const onChange = (e) => setMobile(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    listBarbers(business.id).then(setBarbers)
    getHours(business.id).then(setHours)
  }, [business.id])

  // Cargando = todavía no llegó la primera respuesta del rango actual. Los turnos se escuchan en vivo:
  // lo que se crea, edita, cobra o cancela en cualquier dispositivo aparece al instante.
  const key = `${business.id}|${from}|${to}`
  const loading = loaded !== key

  useEffect(() => {
    return watchByRange(
      business.id,
      from,
      to,
      (list) => {
        setItems(list.filter((i) => i.status !== 'cancelled'))
        setLoaded(key)
      },
      () => setLoaded(key)
    )
  }, [business.id, from, to, key])

  const activeBarbers = barbers.filter((b) => b.active)
  const multi = activeBarbers.length > 1
  const colorOf = (id) => barbers.find((b) => b.id === id)?.color

  // En celular se muestra un solo barbero: estos son los que se pueden elegir.
  let tabs = []
  if (mobile && multi) {
    tabs = barbers.filter((b) => b.active || items.some((i) => i.barberId === b.id))
    if (items.some((i) => !i.barberId)) {
      tabs.push({ id: 'none', name: 'Sin asignar', color: '#9a98b3' })
    }
  }
  const tab = tabs.find((t) => t.id === mobileBarber) ?? tabs[0]
  const current = tab ? tab.id : barber

  const dayBirthdays = week ? [] : birthdaysOn(clients, date)
  // Día que la barbería no atiende (Configuración → Horario laboral): no admite turnos nuevos
  const closed = !week && !isOpenOn(hours, date)

  const visible = items.filter((i) => current === 'all' || (i.barberId ?? 'none') === current)

  let columns = [{ id: null }]
  if (tab) {
    columns = [{ id: tab.id === 'none' ? null : tab.id, color: tab.color }]
  } else if (multi) {
    const shown =
      current === 'all'
        ? barbers.filter((b) => b.active || visible.some((i) => i.barberId === b.id))
        : barbers.filter((b) => b.id === current)
    columns = shown.map((b) => ({ id: b.id, name: b.name, color: b.color }))
    if (current === 'all' && visible.some((i) => !i.barberId)) {
      columns.push({ id: null, name: 'Sin asignar', color: '#9a98b3' })
    }
  }

  // El detalle muestra el turno de la lista en vivo: si otro dispositivo lo cambia se actualiza, y si lo elimina
  // o cancela se cierra solo.
  const detail = selected && !editing ? (items.find((i) => i.id === selected.id) ?? null) : null

  const closeSelected = () => {
    setSelected(null)
    setEditing(false)
  }

  const onSaved = (savedDate, savedBarber) => {
    if (mobile && savedBarber) setMobileBarber(savedBarber)
    setSlot(null)
    setExpress(false)
    setChooser(false)
    closeSelected()
    setDate(savedDate)
  }

  const remove = async (a) => {
    await deleteAppointmentWithCharge(business.id, a.id)
    setSelected(null)
  }

  // Iniciar y Cobrar (misma lógica que en Inicio). La grilla se actualiza sola con la escucha en vivo.
  const start = async (a) => {
    await startAppointment(business.id, a.id)
    setSelected(null)
  }

  const charge = async ({ amount, method }) => {
    await chargeAppointment(business.id, charging, { amount, method })
    setCharging(null)
  }

  const step = week ? 7 : 1

  const openSchedule = () => {
    setChooser(false)
    setSlot({ startMin: defaultStart(date, hours), barberId: tab?.id })
  }

  return (
    <div className={styles.page}>
      <div className={styles.top}>
        <div className={styles.titleWrap}>
          <span className={styles.titleIcon}><Icon name="calendar" size={26} /></span>
          <h1 className={styles.title}>Agenda</h1>
        </div>
        {dayBirthdays.length > 0 && (
          <div className={styles.bday} title={dayBirthdays.map((c) => c.name).join(', ')}>
            <Icon name="gift" size={16} />
            <span>
              {date === today ? 'Cumpleaños hoy' : 'Cumpleaños'}: {dayBirthdays.map((c) => c.name).join(', ')}
            </span>
          </div>
        )}
      </div>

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
            <div className={styles.filter}>
              Barbero:
              <Select
                variant="bare"
                label="Barbero"
                value={barber}
                onChange={setBarber}
                options={[
                  { value: 'all', label: 'Todos' },
                  ...activeBarbers.map((b) => ({ value: b.id, label: b.name, color: b.color })),
                ]}
              />
            </div>
          )}
        </div>

        {tabs.length > 0 && (
          <div className={styles.chipsRow} role="group" aria-label="Barbero">
            {tabs.map((b) => (
              <button
                key={b.id}
                style={{ '--bc': b.color }}
                className={current === b.id ? styles.on : ''}
                onClick={() => setMobileBarber(b.id)}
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
          <button className={`${styles.ctl} ${styles.soft}`} onClick={() => setExpress(true)}>
            <Icon name="bolt" size={18} />
            Turno express
          </button>
          <button
            className={`${styles.ctl} ${styles.primary} ${styles.newBtn}`}
            aria-label="Nuevo turno"
            onClick={() => (mobile ? setChooser(true) : openSchedule())}
          >
            <Icon name="plus" size={20} />
            <span className={styles.newTxt}>Nuevo turno</span>
          </button>
        </div>
      </div>



      {closed && (
        <p className={styles.closed}>
          La barbería no atiende los {DAY_NAMES[dayIndex(date)]}. Podés cambiarlo en Configuración → Horario laboral.
        </p>
      )}

      {week ? (
        <WeekGrid
          start={from}
          openDays={hours.days}
          items={visible}
          barbers={barbers}
          clients={clients}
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
          rangeStart={hours.open / 60}
          rangeEnd={hours.close / 60}
          columns={columns}
          colorOf={colorOf}
          onSlot={(startMin, barberId) => !closed && setSlot({ startMin, barberId })}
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
            hours={hours}
            onSaved={onSaved}
            onCancel={() => setSlot(null)}
          />
        </Modal>
      )}

      {chooser && (
        <Modal
          sheet
          title="¿Cómo querés cargar el turno?"
          subtitle="Seleccioná la modalidad que mejor se adapte al cliente"
          onClose={() => setChooser(false)}
        >
          <NewChooser
            onExpress={() => {
              setChooser(false)
              setExpress(true)
            }}
            onSchedule={openSchedule}
          />
        </Modal>
      )}

      {express && (
        <Modal
          sheet
          title="Turno express"
          icon="bolt"
          onClose={() => setExpress(false)}
        >
          <ExpressForm
            hours={hours}
            barbers={activeBarbers}
            barberId={tab ? tab.id : barber}
            onSaved={onSaved}
            onCancel={() => setExpress(false)}
          />
        </Modal>
      )}

      {detail && (
        <Modal title="Turno" onClose={closeSelected}>
          <AppointmentDetail
            appointment={detail}
            color={colorOf(detail.barberId)}
            onEdit={() => setEditing(true)}
            onDelete={() => remove(detail)}
            onStart={() => start(detail)}
            onCharge={() => {
              setCharging(detail)
              setSelected(null)
            }}
          />
        </Modal>
      )}

      {charging && (
        <Modal title="Cobrar turno" icon="dollar" sheet onClose={() => setCharging(null)}>
          <ChargeForm appointment={charging} onCharge={charge} onCancel={() => setCharging(null)} />
        </Modal>
      )}

      {selected && editing && (
        <Modal title="Editar turno" icon="calendar" wide onClose={closeSelected}>
          <AppointmentForm
            appointment={selected}
            barbers={barbers.filter((b) => b.active || b.id === selected.barberId)}
            hours={hours}
            onSaved={onSaved}
            onCancel={() => setEditing(false)}
          />
        </Modal>
      )}
    </div>
  )
}