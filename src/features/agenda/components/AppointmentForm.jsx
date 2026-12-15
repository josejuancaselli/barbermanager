import { useEffect, useState } from 'react'
import Avatar from '../../../components/ui/Avatar'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { useBusiness } from '../../../context/BusinessContext'
import { formatMoney } from '../../../utils/format'
import { createClient, listClients } from '../../clients/api'
import { listServices } from '../../services/api'
import { checkOverlap, createAppointment } from '../api'
import { fmtTime, parseTime } from '../time'
import styles from './AppointmentForm.module.css'

const DURATIONS = [15, 30, 45, 60, 90]

const norm = (s = '') =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function AppointmentForm({ date, startMin, barbers, barberId, onSaved, onCancel }) {
  const { business } = useBusiness()
  const [clients, setClients] = useState([])
  const [services, setServices] = useState([])
  const [f, setF] = useState({
    date,
    time: fmtTime(startMin),
    duration: 30,
    serviceId: '',
    price: '',
    notes: '',
  })
  const [barber, setBarber] = useState(() =>
    barbers.some((b) => b.id === barberId) ? barberId : (barbers[0]?.id ?? null)
  )
  const [text, setText] = useState('')
  const [client, setClient] = useState(null)
  const [createNew, setCreateNew] = useState(false)
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    listClients(business.id).then((c) => setClients(c.filter((x) => x.active !== false)))
    listServices(business.id).then((s) => setServices(s.filter((x) => x.active !== false)))
  }, [business.id])

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const onService = (id) => {
    const s = services.find((x) => x.id === id)
    setF((p) => ({ ...p, serviceId: id, price: s ? String(s.price) : p.price }))
  }

  const matches =
    text.trim() && !client
      ? clients
          .filter((c) => norm(c.name).includes(norm(text)) || (c.phone || '').includes(text))
          .slice(0, 5)
      : []

  const startNow = parseTime(f.time || '')
  const dur = Number(f.duration)
  const endLabel =
    Number.isFinite(startNow) && dur >= 5 && startNow + dur <= 24 * 60 ? fmtTime(startNow + dur) : ''

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    const start = parseTime(f.time || '')
    const duration = Number(f.duration)
    if (!f.date || !f.time) return setError('Elegí fecha y hora.')
    if (!duration || duration < 5) return setError('La duración debe ser de al menos 5 minutos.')
    const end = start + duration
    if (end > 24 * 60) return setError('El turno no puede pasar de medianoche.')

    setSaving(true)
    try {
      await checkOverlap(business.id, f.date, start, end, barber)

      const name = (client?.name ?? text).trim()
      let clientId = client?.id ?? null
      if (!client && createNew && name) {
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

      await createAppointment(business.id, {
        date: f.date,
        startMin: start,
        endMin: end,
        barberId: b?.id ?? null,
        barberName: b?.name ?? '',
        clientId,
        clientName: name,
        clientPhone: client?.phone ?? (createNew ? phone.trim() : ''),
        serviceId: s?.id ?? null,
        serviceName: s?.name ?? '',
        price: Number(f.price.replace(/\D/g, '')) || 0,
        notes: f.notes.trim(),
      })
      onSaved(f.date)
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
            <div>
              <strong>{client.name}</strong>
              {client.phone && <span>{client.phone}</span>}
            </div>
            <button type="button" onClick={() => setClient(null)} aria-label="Quitar cliente">
              ×
            </button>
          </div>
        ) : (
          <div className={styles.search}>
            <Icon name="search" size={18} />
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Buscar cliente o escribir un nombre"
              aria-label="Cliente"
              autoComplete="off"
            />
          </div>
        )}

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

        {!client && text.trim() && (
          <label className={styles.toggle}>
            <input type="checkbox" checked={createNew} onChange={(e) => setCreateNew(e.target.checked)} />
            Guardar «{text.trim()}» como cliente nuevo
          </label>
        )}
        {!client && text.trim() && createNew && (
          <input
            className={styles.plain}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Teléfono (opcional)"
            inputMode="tel"
          />
        )}
        {!client && !createNew && (
          <p className={styles.hint}>Sin cliente elegido, el turno se anota solo con el nombre.</p>
        )}
      </section>

      <section className={styles.sec}>
        <h3>Servicio</h3>
        {services.length === 0 ? (
          <p className={styles.hint}>No hay servicios activos.</p>
        ) : (
          <div className={styles.pick} role="group" aria-label="Servicio">
            {services.map((s) => (
              <button
                type="button"
                key={s.id}
                className={f.serviceId === s.id ? styles.on : ''}
                aria-pressed={f.serviceId === s.id}
                onClick={() => onService(f.serviceId === s.id ? '' : s.id)}
              >
                <span>{s.name}</span>
                <small>{formatMoney(s.price)}</small>
              </button>
            ))}
          </div>
        )}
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
        <h3>Horario</h3>
        <div className={styles.panel}>
          <div className={styles.row}>
            <label className={styles.field}>
              <span>Fecha</span>
              <input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} />
            </label>
            <label className={styles.field}>
              <span>Hora</span>
              <input type="time" step="300" value={f.time} onChange={(e) => set('time', e.target.value)} />
            </label>
          </div>

          <div className={styles.dur} role="group" aria-label="Duración">
            {DURATIONS.map((d) => (
              <button
                type="button"
                key={d}
                className={dur === d ? styles.on : ''}
                aria-pressed={dur === d}
                onClick={() => set('duration', d)}
              >
                {d}
              </button>
            ))}
            <label className={styles.min}>
              <input
                type="number"
                min="5"
                step="5"
                value={f.duration}
                onChange={(e) => set('duration', e.target.value)}
                aria-label="Duración en minutos"
              />
              min
            </label>
          </div>

          {endLabel && (
            <p className={styles.end}>
              <Icon name="clock" size={16} /> Termina a las <b>{endLabel}</b>
            </p>
          )}
        </div>
      </section>

      <section className={styles.sec}>
        <h3>Detalles</h3>
        <div className={styles.row}>
          <label className={`${styles.field} ${styles.price}`}>
            <span>Precio</span>
            <div className={styles.money}>
              <b>$</b>
              <input
                value={f.price}
                onChange={(e) => set('price', e.target.value)}
                inputMode="numeric"
                placeholder="0"
              />
            </div>
          </label>
          <label className={styles.field}>
            <span>Observaciones</span>
            <input
              value={f.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Opcional"
            />
          </label>
        </div>
      </section>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.foot}>
        <Button type="button" onClick={onCancel}>
          Cancelar
        </Button>
        <Button primary type="submit" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar turno'}
        </Button>
      </div>
    </form>
  )
}