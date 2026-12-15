import { useEffect, useRef, useState } from 'react'
import Button from '../../../components/ui/Button'
import Dropdown from '../../../components/ui/Dropdown'
import Icon from '../../../components/ui/Icon'
import { useBusiness } from '../../../context/BusinessContext'
import { formatDuration, formatMoney } from '../../../utils/format'
import { listServices } from '../../services/api'
import { createAppointment } from '../api'
import { fmtTime, toDateStr } from '../time'
import styles from './ExpressForm.module.css'

const DURATIONS = [15, 30, 45, 60, 75, 90, 105, 120]

const durationLabel = (d) => (d === 60 ? '1 hora' : d < 60 ? `${d} minutos` : formatDuration(d))

// Hora actual redondeada al cuarto de hora más cercano
const nowSlot = () => {
  const n = new Date()
  return Math.round((n.getHours() * 60 + n.getMinutes()) / 15) * 15
}

// Turno al paso: hoy, a la hora actual redondeada. Sin cliente y sin chequeo de superposición.
export default function ExpressForm({ barbers, barberId, onSaved, onCancel }) {
  const { business } = useBusiness()
  const amount = useRef(null)
  const [services, setServices] = useState([])
  const [serviceId, setServiceId] = useState('')
  const [price, setPrice] = useState('')
  const [duration, setDuration] = useState(30)
  const [barber, setBarber] = useState(() =>
    barbers.some((b) => b.id === barberId) ? barberId : (barbers[0]?.id ?? null)
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    listServices(business.id).then((s) => {
      const list = s.filter((x) => x.active !== false)
      setServices(list)
      if (list[0]) {
        setServiceId(list[0].id)
        setPrice(String(list[0].price))
      }
    })
  }, [business.id])

  const pickService = (s) => {
    setServiceId(s.id)
    setPrice(String(s.price))
  }

  const pickOther = () => {
    setServiceId('')
    setPrice('')
    amount.current?.focus()
  }

  const submit = async (e) => {
    e.preventDefault()
    const value = Number(price)
    if (!value) return setError('Ingresá el monto a cobrar.')
    setError('')
    setSaving(true)
    try {
      const start = Math.min(nowSlot(), 24 * 60 - duration)
      const s = services.find((x) => x.id === serviceId)
      const b = barbers.find((x) => x.id === barber)
      const date = toDateStr(new Date())
      await createAppointment(business.id, {
        date,
        startMin: start,
        endMin: start + duration,
        barberId: b?.id ?? null,
        barberName: b?.name ?? '',
        clientId: null,
        clientName: '',
        clientPhone: '',
        serviceId: s?.id ?? null,
        serviceName: s?.name ?? '',
        price: value,
        notes: '',
        type: 'express',
      })
      onSaved(date, b?.id ?? null)
    } catch {
      setSaving(false)
      setError('No se pudo guardar el turno. Probá de nuevo.')
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <section className={styles.sec}>
        <h3>
          <Icon name="scissors" size={18} />
          Servicio
        </h3>
        <div className={styles.chips} role="group" aria-label="Servicio">
          {services.map((s) => (
            <button
              type="button"
              key={s.id}
              className={serviceId === s.id ? styles.on : ''}
              aria-pressed={serviceId === s.id}
              onClick={() => pickService(s)}
            >
              <Icon name="scissors" size={22} />
              <b>{s.name}</b>
              <small>{formatMoney(s.price)}</small>
            </button>
          ))}
          <button
            type="button"
            className={serviceId === '' ? styles.on : ''}
            aria-pressed={serviceId === ''}
            onClick={pickOther}
          >
            <Icon name="plus" size={22} />
            <b>Otro monto</b>
          </button>
        </div>

        <div className={styles.row}>
          <div>
            <label className={styles.money}>
              <span>$</span>
              <input
                ref={amount}
                value={price ? Number(price).toLocaleString('es-AR') : ''}
                onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
                inputMode="numeric"
                placeholder="0"
                aria-label="Monto a cobrar"
              />
              <Icon name="pencil" size={18} />
            </label>
            <small className={styles.cap}>Monto a cobrar</small>
          </div>

          <Dropdown
            align="right"
            trigger={({ open, toggle }) => (
              <button
                type="button"
                className={styles.dur}
                aria-label="Duración"
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={toggle}
              >
                <Icon name="clock" size={18} />
                {formatDuration(duration)}
              </button>
            )}
          >
            {(close) =>
              DURATIONS.map((d) => (
                <button
                  type="button"
                  key={d}
                  role="option"
                  aria-selected={d === duration}
                  className={`${styles.opt} ${d === duration ? styles.strong : ''}`}
                  onClick={() => {
                    setDuration(d)
                    close()
                  }}
                >
                  {durationLabel(d)}
                </button>
              ))
            }
          </Dropdown>
        </div>
      </section>

      {barbers.length > 1 && (
        <section className={styles.sec}>
          <h3>
            <Icon name="user" size={18} />
            Barbero
          </h3>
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
                <i />
                {b.name}
              </button>
            ))}
          </div>
        </section>
      )}

      <p className={styles.hint}>Se registra hoy a las {fmtTime(nowSlot() % (24 * 60))}.</p>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.foot}>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          Cancelar
        </button>
        <Button primary type="submit" disabled={saving}>
          <Icon name="check" size={18} />
          {saving ? 'Guardando…' : 'Guardar corte al paso'}
        </Button>
      </div>
    </form>
  )
}