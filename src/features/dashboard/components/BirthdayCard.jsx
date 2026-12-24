import { useMemo } from 'react'
import Icon from '../../../components/ui/Icon'
import { dayNum, dayShort, toDateStr } from '../../agenda/time'
import { upcomingBirthdays } from '../../clients/birthdays'
import { useClients } from '../../clients/ClientsContext'
import styles from './BirthdayCard.module.css'

const DAYS = 7

// Próximos cumpleaños de clientes (hoy y los 7 días siguientes). Usa los clientes ya cargados: 0 lecturas.
// `bookedToday`: ids de clientes con turno hoy (solo se puede saber de hoy sin leer más turnos).
export default function BirthdayCard({ bookedToday }) {
  const { clients } = useClients()
  const today = toDateStr(new Date())
  const list = useMemo(() => upcomingBirthdays(clients, today, DAYS), [clients, today])

  const when = (date) => {
    if (date === today) return 'Hoy'
    return `${dayShort(date)} ${dayNum(date)}`
  }

  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <h2>Próximos cumpleaños</h2>
        <p>Clientes, próximos {DAYS} días</p>
      </div>
      {list.length === 0 ? (
        <p className={styles.empty}>Sin cumpleaños en los próximos {DAYS} días</p>
      ) : (
        <ul className={styles.list}>
          {list.map(({ client, date, age }) => (
            <li key={client.id} className={date === today ? styles.today : ''}>
              <Icon name="gift" size={18} />
              <span className={styles.who}>
                <strong>{client.name}</strong>
                <small>
                  {age > 0 ? `Cumple ${age}` : 'Cumpleaños'}
                  {client.phone ? ` · ${client.phone}` : ''}
                  {date === today && bookedToday?.has(client.id) ? ' · Tiene turno hoy' : ''}
                </small>
              </span>
              <b>{when(date)}</b>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}