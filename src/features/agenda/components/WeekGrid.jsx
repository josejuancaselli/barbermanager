import Icon from '../../../components/ui/Icon'
import { birthdaysOn } from '../../clients/birthdays'
import { STATUS_LABEL, normalizeStatus } from '../status'
import { dayIndex } from '../../settings/api'
import { addDays, dayNum, dayShort, fmtTime, toDateStr } from '../time'
import styles from './WeekGrid.module.css'

const MAX = 4

export default function WeekGrid({ start, items, barbers, clients = [], openDays, loading, onDay, onSelect }) {
  const today = toDateStr(new Date())
  // Los días cerrados no se muestran, salvo que tengan turnos cargados antes de cerrarlos
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter(
    (d) => openDays?.[dayIndex(d)] !== false || items.some((i) => i.date === d)
  )
  const colorOf = (id) => barbers.find((b) => b.id === id)?.color

  return (
    <div
      className={`${styles.week} ${loading ? styles.loading : ''}`}
      style={{ gridTemplateColumns: `repeat(${days.length}, minmax(150px, 1fr))` }}
    >
      {days.map((d) => {
        const list = items.filter((i) => i.date === d)
        const bdays = birthdaysOn(clients, d)
        return (
          <div key={d} className={`${styles.day} ${d === today ? styles.today : ''}`}>
            <button className={styles.head} onClick={() => onDay(d)}>
              <span>{dayShort(d)}</span>
              <b>{dayNum(d)}</b>
              <small>
                {list.length ? `${list.length} turno${list.length > 1 ? 's' : ''}` : 'Sin turnos'}
              </small>
            </button>

            {bdays.length > 0 && (
              <div className={styles.bday} title={bdays.map((c) => c.name).join(', ')}>
                <Icon name="gift" size={14} />
                <span>{bdays.length === 1 ? bdays[0].name : `${bdays.length} cumpleaños`}</span>
              </div>
            )}

            {list.slice(0, MAX).map((a) => {
              const status = normalizeStatus(a.status)
              return (
                <button
                  key={a.id}
                  className={`${styles.item} ${styles[`i_${status}`] ?? ''}`}
                  style={{ '--bc': colorOf(a.barberId) }}
                  onClick={() => onSelect(a)}
                >
                  <span className={styles.top}>
                    <span>{fmtTime(a.startMin)}</span>
                    {status !== 'scheduled' && (
                      <span className={`${styles.tag} ${styles[status]}`}>{STATUS_LABEL[status]}</span>
                    )}
                  </span>
                  <strong>{a.clientName || 'Sin nombre'}</strong>
                  <span className={styles.sv}>
                    <em>{a.serviceName || 'Sin servicio'}</em>
                    {a.barberName && (
                      <i style={{ background: colorOf(a.barberId) }} title={a.barberName}>
                        {a.barberName.trim()[0]?.toUpperCase()}
                      </i>
                    )}
                  </span>
                </button>
              )
            })}

            {list.length > MAX && (
              <button className={styles.more} onClick={() => onDay(d)}>
                +{list.length - MAX} ver más
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}