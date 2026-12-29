import { useEffect, useState } from 'react'
import CardHead from '../../../components/ui/CardHead'
import Select from '../../../components/ui/Select'
import { useBusiness } from '../../../context/BusinessContext'
import { fmtTime } from '../../agenda/time'
import { DAY_LETTERS, DAY_NAMES, getHours, saveHours } from '../api'
import styles from './HoursCard.module.css'

// De 00:00 a 23:30, cada media hora
const TIMES = Array.from({ length: 48 }, (_, i) => i * 30)

const cap = (s) => s[0].toUpperCase() + s.slice(1)

// "Lunes a Sábado", "Lun, Mié, Vie", "Todos los días"
function daysLabel(days) {
  const open = days.map((v, i) => (v ? i : -1)).filter((i) => i >= 0)
  if (open.length === 7) return 'Todos los días'
  if (open.length === 1) return cap(DAY_NAMES[open[0]])
  if (open[open.length - 1] - open[0] === open.length - 1) {
    return `${cap(DAY_NAMES[open[0]])} a ${cap(DAY_NAMES[open[open.length - 1]])}`
  }
  return open.map((i) => cap(DAY_NAMES[i]).slice(0, 3)).join(', ')
}

export default function HoursCard() {
  const { business } = useBusiness()
  const [hours, setHours] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getHours(business.id)
      .then(setHours)
      .catch(() => setError('No se pudo cargar el horario.'))
  }, [business.id])

  const change = (key, value) => update({ ...hours, [key]: Number(value) })

  // Al menos un día tiene que quedar abierto
  const toggleDay = (i) => {
    const days = hours.days.map((v, j) => (j === i ? !v : v))
    if (days.some(Boolean)) update({ ...hours, days })
  }

  const update = async (next) => {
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
              {DAY_LETTERS.map((d, i) => (
                <button
                  type="button"
                  key={i}
                  title={cap(DAY_NAMES[i])}
                  aria-label={cap(DAY_NAMES[i])}
                  aria-pressed={hours.days[i]}
                  onClick={() => toggleDay(i)}
                  className={`${styles.day} ${hours.days[i] ? styles.dayOn : styles.dayOff}`}
                >
                  {d}
                </button>
              ))}
            </div>
            <span className={styles.range}>
              {daysLabel(hours.days)} • {fmtTime(hours.open)} - {fmtTime(hours.close)}
            </span>
          </div>
        </>
      )}

      <p className={error ? styles.error : styles.hint} role="status">
        {error || 'Se aplica a la Agenda y a los turnos nuevos. Los días cerrados no se muestran en la semana ni admiten turnos nuevos.'}
      </p>
    </section>
  )
}