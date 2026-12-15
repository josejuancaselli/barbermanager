import { useEffect, useState } from 'react'
import Icon from '../../../components/ui/Icon'
import { useBusiness } from '../../../context/BusinessContext'
import { fmtTime } from '../../agenda/time'
import { getHours, saveHours } from '../api'
import styles from './HoursCard.module.css'

// De 00:00 a 23:30, cada media hora
const TIMES = Array.from({ length: 48 }, (_, i) => i * 30)

export default function HoursCard() {
  const { business } = useBusiness()
  const [hours, setHours] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    getHours(business.id)
      .then(setHours)
      .catch(() => setMessage('No se pudo cargar el horario.'))
  }, [business.id])

  const change = async (key, value) => {
    const next = { ...hours, [key]: Number(value) }
    setHours(next)
    setMessage('Guardando…')
    try {
      await saveHours(business.id, next)
      setMessage('Guardado')
    } catch {
      setHours(hours)
      setMessage('No se pudo guardar. Probá de nuevo.')
    }
  }

  const field = (key, label, options) => (
    <label className={styles.field}>
      <span>{label}</span>
      <select value={hours[key]} onChange={(e) => change(key, e.target.value)}>
        {options.map((t) => (
          <option key={t} value={t}>
            {fmtTime(t)}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <section className={styles.card}>
      <h2>
        <Icon name="clock" /> Horario laboral
      </h2>

      {hours && (
        <div className={styles.row}>
          {/* Cada lista solo ofrece horas compatibles con la otra */}
          {field('open', 'Apertura', TIMES.filter((t) => t < hours.close))}
          {field('close', 'Cierre', TIMES.filter((t) => t > hours.open))}
        </div>
      )}

      <p className={styles.hint} role="status">
        {message || 'Define las horas de la agenda y las que se pueden elegir al crear un turno.'}
      </p>
    </section>
  )
}