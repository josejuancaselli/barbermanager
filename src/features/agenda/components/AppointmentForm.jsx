import { useEffect, useState } from 'react'
import Avatar from '../../../components/ui/Avatar'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { useBusiness } from '../../../context/BusinessContext'
import { formatDuration } from '../../../utils/format'
import { createClient, listClients } from '../../clients/api'
import { listServices } from '../../services/api'
import { checkOverlap, createAppointment, updateAppointment } from '../api'
import { fmtTime, parseTime } from '../time'
import styles from './AppointmentForm.module.css'

const DURATIONS = [15, 30, 45, 60, 75, 90, 105, 120]

// Suma el valor actual a las opciones si no está en la lista (turnos con otro horario o duración).
const withValue = (list, v) => (list.includes(v) ? list : [...list, v].sort((x, y) => x - y))

const norm = (s = '') =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function Select({ lead, label, value, onChange, children }) {
  return (
    <div className={styles.control}>
      {lead}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
      <Icon name="chevronDown" size={18} />
    </div>
  )
}

// Con `appointment` el formulario edita ese turno; sin él crea uno nuevo.
export default function AppointmentForm({
  appointment: a,
  date,
  startMin,
  barbers,
  barberId,
  hours,
  onSaved,
  onCancel,
}) {
  const { business } = useBusiness()
  // El servicio del turno conserva su nombre y precio, aunque haya cambiado o ya no exista.
  const own = a?.serviceId ? { id: a.serviceId, name: a.serviceName, price: a.price } : null
  const [clients, setClients] = useState([])
  const [services, setServices] = useState(own ? [own] : [])
  const [f, setF] = useState({
    date: a?.date ?? date,
    time: fmtTime(a?.startMin ?? startMin),
    duration: a ? a.endMin - a.startMin : 30,
    serviceId: a?.serviceId ?? '',
    price: a?.price ? String(a.price) : '',
    notes: a?.notes ?? '',
  })
  const [barber, setBarber] = useState(() => {
    if (a) return a.barberId ?? null
    return barbers.some((b) => b.id === barberId) ? barberId : (barbers[0]?.id ?? null)
  })
  const [text, setText] = useState(a && !a.clientId ? a.clientName : '')
  const [client, setClient] = useState(
    a?.clientId ? { id: a.clientId, name: a.clientName, phone: a.clientPhone } : null
  )
  const [adding, setAdding] = useState(false)
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    listClients(business.id).then((c) => setClients(c.filter((x) => x.active !== false)))
    listServices(business.id).then((s) => {
      const list = s
        .filter((x) => x.active !== false || x.id === own?.id)
        .map((x) => (x.id === own?.id ? own : x))
      if (own && !list.some((x) => x.id === own.id)) list.push(own)
      setServices(list)
    })
  }, [business.id])

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const onService = (id) => {
    const s = services.find((x) => x.id === id)
    setF((p) => ({ ...p, serviceId: id, price: s ? String(s.price) : p.price }))
  }

  const matches =
    text.trim() && !client && !adding
      ? clients
          .filter((c) => norm(c.name).includes(norm(text)) || (c.phone || '').includes(text))
          .slice(0, 5)
      : []

  // Inicios posibles: desde la apertura hasta 15 min antes del cierre
  const times = []
  for (let t = hours.open; t < hours.close; t += 15) times.push(t)

  const startNow = parseTime(f.time)
  const dur = Number(f.duration)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    const start = parseTime(f.time)
    const duration = Number(f.duration)
    if (!f.date) return setError('Elegí la fecha.')
    if (adding && !text.trim()) return setError('Escribí el nombre del cliente nuevo.')
    const end = start + duration
    if (end > 24 * 60) return setError('El turno no puede pasar de medianoche.')

    setSaving(true)
    try {
      await checkOverlap(business.id, f.date, start, end, barber, a?.id)

      const name = (client?.name ?? text).trim()
      let clientId = client?.id ?? null
      if (!client && adding) {
        const ref = await createClient(business.id, {
          name,
          phone: phone.trim(),
          birthDate: '',
          notes: '',
        })
        clientId = ref.id
      }
      const s = services.find((x) => x.id === f.serviceId)
      const b = barbers.find((x) => x.id === barber)

      const data = {
        date: f.date,
        startMin: start,
        endMin: end,
        barberId: b?.id ?? null,
        barberName: b?.name ?? '',
        clientId,
        clientName: name,
        clientPhone: client?.phone ?? (adding ? phone.trim() : ''),
        serviceId: s?.id ?? null,
        serviceName: s?.name ?? '',
        price: Number(f.price.replace(/\D/g, '')) || 0,
        notes: f.notes.trim(),
      }
      if (a) await updateAppointment(business.id, a.id, data)
      else await createAppointment(business.id, data)
      onSaved(f.date, data.barberId)
    } catch (err) {
      setSaving(false)
      if (err.clash) {
        const c = err.clash
        setError(
          `Se superpone con ${c.clientName || 'otro turno'} (${fmtTime(c.startMin)}–${fmtTime(c.endMin)}).`
        )
      } else {
        setError('No se pudo guardar el turno. Probá de nuevo.')
      }
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <section className={styles.sec}>
        <h3>Cliente</h3>
        {client ? (
          <div className={styles.picked}>
            <Avatar name={client.name} size={36} />
            <div className={styles.who}>
              <strong>{client.name}</strong>
              {client.phone && <span>{client.phone}</span>}
            </div>
            <button type="button" onClick={() => setClient(null)} aria-label="Quitar cliente">
              <Icon name="close" size={18} />
            </button>
          </div>
        ) : adding ? (
          <>
            <div className={styles.two}>
              <input
                className={styles.input}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Nombre"
                aria-label="Nombre del cliente nuevo"
                autoFocus
              />
              <input
                className={styles.input}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Teléfono (opcional)"
                aria-label="Teléfono"
                inputMode="tel"
              />
            </div>
            <button type="button" className={styles.link} onClick={() => setAdding(false)}>
              Volver a buscar
            </button>
          </>
        ) : (
          <>
            <div className={styles.control}>
              <Icon name="search" />
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Buscar cliente por nombre o teléfono…"
                aria-label="Cliente"
                autoComplete="off"
              />
            </div>
            {matches.length > 0 && (
              <ul className={styles.list}>
                {matches.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => setClient(c)}>
                      <Avatar name={c.name} size={28} />
                      <span>{c.name}</span>
                      {c.phone && <small>{c.phone}</small>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {text.trim() && (
              <p className={styles.hint}>
                Si no elegís un cliente, se anota solo el nombre «{text.trim()}».
              </p>
            )}
            <div className={styles.or}>o</div>
            <button type="button" className={styles.add} onClick={() => setAdding(true)}>
              <Icon name="userPlus" />
              Agregar nuevo cliente
            </button>
          </>
        )}
      </section>

      <section className={styles.sec}>
        <h3>Servicio</h3>
        <div className={styles.service}>
          <Select
            lead={<Icon name="scissors" />}
            label="Servicio"
            value={f.serviceId}
            onChange={onService}
          >
            <option value="">Sin servicio</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>

          <label className={styles.stat}>
            <Icon name="clock" />
            <span>
              <select value={dur} onChange={(e) => set('duration', Number(e.target.value))}>
                {withValue(DURATIONS, dur).map((d) => (
                  <option key={d} value={d}>
                    {formatDuration(d)}
                  </option>
                ))}
              </select>
              <small>Duración</small>
            </span>
            <Icon name="chevronDown" size={14} />
          </label>

          <label className={styles.stat}>
            <Icon name="tag" />
            <span>
              <span className={styles.money}>
                $
                <input
                  value={f.price}
                  onChange={(e) => set('price', e.target.value)}
                  inputMode="numeric"
                  placeholder="0"
                />
              </span>
              <small>Precio</small>
            </span>
          </label>
        </div>
      </section>

            {barbers.length > 1 && (
        <section className={styles.sec}>
          <h3>Barbero</h3>
          <div className={styles.pick} role="group" aria-label="Barbero">
            {barbers.map((b) => (
              <button
                type="button"
                key={b.id}
                style={{ '--bc': b.color }}
                className={barber === b.id ? styles.on : ''}
                aria-pressed={barber === b.id}
                onClick={() => setBarber(b.id)}
              >
                <i className={styles.dot} />
                <span>{b.name}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className={styles.sec}>
        <h3>Fecha y horario</h3>
        <div className={styles.two}>
          <div className={styles.control}>
            <Icon name="calendar" />
            <input
              type="date"
              value={f.date}
              onChange={(e) => set('date', e.target.value)}
              aria-label="Fecha"
            />
            <Icon name="chevronDown" size={18} />
          </div>
          <Select
            lead={<Icon name="clock" />}
            label="Hora"
            value={startNow}
            onChange={(v) => set('time', fmtTime(Number(v)))}
          >
            {withValue(times, startNow).map((t) => (
              <option key={t} value={t}>
                {fmtTime(t)}
              </option>
            ))}
          </Select>
        </div>
        {startNow + dur <= 24 * 60 && (
          <p className={styles.hint}>Termina a las {fmtTime(startNow + dur)}</p>
        )}
      </section>

      <section className={styles.sec}>
        <h3>Observaciones (opcional)</h3>
        <textarea
          className={styles.input}
          rows={2}
          value={f.notes}
          onChange={(e) => set('notes', e.target.value)}
          placeholder="Agregar alguna observación…"
          aria-label="Observaciones"
        />
      </section>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.foot}>
        <Button type="button" onClick={onCancel}>
          Cancelar
        </Button>
        <Button primary type="submit" disabled={saving}>
          <Icon name="calendar" size={18} />
          {saving ? 'Guardando…' : a ? 'Guardar cambios' : 'Crear turno'}
        </Button>
      </div>
    </form>
  )
}