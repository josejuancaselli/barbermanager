import { useEffect, useState } from 'react'
import CardHead from '../../../components/ui/CardHead'
import Select from '../../../components/ui/Select'
import { useBusiness } from '../../../context/BusinessContext'
import { fmtTime } from '../../agenda/time'
import { getHours, saveHours } from '../api'
import styles from './HoursCard.module.css'

// De 00:00 a 23:30, cada media hora
const TIMES = Array.from({ length: 48 }, (_, i) => i * 30)

// PLACEHOLDER: los días laborales todavía no se guardan; hoy el horario aplica a todos los días.
const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

export default function HoursCard() {
  const { business } = useBusiness()
  const [hours, setHours] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getHours(business.id)
      .then(setHours)
      .catch(() => setError('No se pudo cargar el horario.'))
  }, [business.id])

  const change = async (key, value) => {
    const next = { ...hours, [key]: Number(value) }
    setHours(next)
    setError('')
    try {
      await saveHours(business.id, next)
    } catch {
      setHours(hours)
      setError('No se pudo guardar. Probá de nuevo.')
    }
  }

  const field = (key, label, options) => (
    <div className={styles.field}>
      <span>{label}</span>
      <Select
        icon="clock"
        label={label}
        value={hours[key]}
        onChange={(v) => change(key, v)}
        options={options.map((t) => ({ value: t, label: fmtTime(t) }))}
      />
    </div>
  )

  return (
    <section className={styles.card}>
      <CardHead icon="clock" title="Horario laboral" sub="Define las horas de la agenda para turnos" />

      {hours && (
        <>
          <div className={styles.row}>
            {/* Cada lista solo ofrece horas compatibles con la otra */}
            {field('open', 'Apertura', TIMES.filter((t) => t < hours.close))}
            {field('close', 'Cierre', TIMES.filter((t) => t > hours.open))}
          </div>

          <div className={styles.days}>
            <div className={styles.chips} role="group" aria-label="Días laborales">
              {DAYS.map((d, i) => (
                <button
                  type="button"
                  key={i}
                  title="Próximamente"
                  className={`${styles.day} ${i === 5 ? styles.dayOn : ''} ${i === 6 ? styles.dayOff : ''}`}
                >
                  {d}
                </button>
              ))}
            </div>
            <span className={styles.range}>
              Lunes a Sábado • {fmtTime(hours.open)} - {fmtTime(hours.close)}
            </span>
          </div>
        </>
      )}

      <p className={error ? styles.error : styles.hint} role="status">
        {error || 'Se aplica a la Agenda y a la creación de turnos nuevos'}
      </p>
    </section>
  )
}