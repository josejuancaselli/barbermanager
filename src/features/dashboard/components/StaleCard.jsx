import { useState } from 'react'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { formatMoney } from '../../../utils/format'
import { dayNum, dayShort, fmtTime } from '../../agenda/time'
import styles from './StaleCard.module.css'

// Turnos sin cerrar: los de hoy cuya hora ya terminó y los de días anteriores que quedaron en curso.
// Hay que cobrarlos o cancelarlos.
export default function StaleCard({ items, today, busyId, onCharge, onCancel }) {
  const [confirmId, setConfirmId] = useState(null)

  return (
    <section className={styles.box} aria-label="Turnos sin cerrar">
      <div className={styles.head}>
        <Icon name="info" size={20} />
        <div>
          <h2>Turnos sin cerrar</h2>
          <p>Ya terminaron. Cobralos o cancelalos para cerrarlos.</p>
        </div>
      </div>

      <div className={styles.list}>
        {items.map((a) => {
          const who = a.clientName || (a.type === 'express' ? 'Turno express' : 'Sin nombre')
          const busy = busyId === a.id
          return (
            <div className={styles.row} key={a.id}>
              <div className={styles.date}>
                {a.date === today ? 'Hoy' : `${dayShort(a.date)} ${dayNum(a.date)}`}
                <span>{fmtTime(a.startMin)}</span>
              </div>
              <div className={styles.main}>
                <strong>{who}</strong>
                <span>
                  {a.serviceName || 'Sin servicio'}
                  {a.barberName ? ` · ${a.barberName}` : ''} · {formatMoney(a.price || 0)}
                </span>
              </div>
              {confirmId === a.id ? (
                <div className={styles.actions}>
                  <Button onClick={() => setConfirmId(null)} disabled={busy}>
                    Volver
                  </Button>
                  <Button
                    danger
                    onClick={() => {
                      setConfirmId(null)
                      onCancel(a)
                    }}
                    disabled={busy}
                  >
                    Sí, cancelar
                  </Button>
                </div>
              ) : (
                <div className={styles.actions}>
                  <Button danger onClick={() => setConfirmId(a.id)} disabled={busy}>
                    Cancelar
                  </Button>
                  <Button primary onClick={() => onCharge(a)} disabled={busy}>
                    <Icon name="dollar" size={16} />
                    Cobrar
                  </Button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}