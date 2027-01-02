import { useMemo } from 'react'
import Icon from '../../../components/ui/Icon'
import { toDateStr } from '../../agenda/time'
import { upcomingBirthdays } from '../../clients/birthdays'
import { useClients } from '../../clients/ClientsContext'
import styles from './BirthdayCard.module.css'

// Cumpleaños de clientes de hoy y mañana; sin ninguno, la tarjeta no se muestra.
// Usa los clientes ya cargados: 0 lecturas.
// `bookedToday`: ids de clientes con turno hoy (solo se puede saber de hoy sin leer más turnos).
export default function BirthdayCard({ bookedToday }) {
  const { clients } = useClients()
  const today = toDateStr(new Date())
  const list = useMemo(() => upcomingBirthdays(clients, today, 1), [clients, today])

  if (list.length === 0) return null

  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <h2>Cumpleaños</h2>
        <p>Clientes, hoy y mañana</p>
      </div>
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
            <b>{date === today ? 'Hoy' : 'Mañana'}</b>
          </li>
        ))}
      </ul>
    </section>
  )
}