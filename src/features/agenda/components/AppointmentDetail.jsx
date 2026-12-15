import { useState } from 'react'
import Avatar from '../../../components/ui/Avatar'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { formatDuration, formatMoney } from '../../../utils/format'
import { STATUS_LABEL, normalizeStatus } from '../status'
import { dayLabel, fmtTime } from '../time'
import styles from './AppointmentDetail.module.css'

export default function AppointmentDetail({ appointment: a, color, onStatus, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const status = normalizeStatus(a.status)

  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch {
      setBusy(false)
      setError('No se pudo completar la acción. Probá de nuevo.')
    }
  }

  return (
    <div className={styles.box}>
      <div className={styles.head}>
        <Avatar name={a.clientName || '?'} size={48} />
        <div className={styles.who}>
          <strong>{a.clientName || 'Sin nombre'}</strong>
          {a.clientPhone && (
            <span>
              <Icon name="phone" size={14} />
              {a.clientPhone}
            </span>
          )}
        </div>
        <span className={`${styles.tag} ${styles[status]}`}>{STATUS_LABEL[status]}</span>
      </div>

      <ul className={styles.info}>
        <li>
          <Icon name="calendar" />
          <span>{dayLabel(a.date)}</span>
        </li>
        <li>
          <Icon name="clock" />
          <span>
            {fmtTime(a.startMin)}–{fmtTime(a.endMin)} · {formatDuration(a.endMin - a.startMin)}
          </span>
        </li>
        <li>
          <Icon name="scissors" />
          <span>{a.serviceName || 'Sin servicio'}</span>
          {a.price > 0 && <b>{formatMoney(a.price)}</b>}
        </li>
        {a.barberName && (
          <li>
            <Icon name="users" />
            <span>
              <i className={styles.dot} style={{ '--bc': color }} />
              {a.barberName}
            </span>
          </li>
        )}
        {a.notes && (
          <li>
            <Icon name="file" />
            <span>{a.notes}</span>
          </li>
        )}
      </ul>

      {error && <p className={styles.error}>{error}</p>}

      {confirmDelete ? (
        <div className={styles.confirm}>
          <p>¿Eliminar este turno? No se puede deshacer.</p>
          <div className={styles.confirmActions}>
            <Button onClick={() => setConfirmDelete(false)} disabled={busy}>
              Volver
            </Button>
            <Button danger onClick={() => run(onDelete)} disabled={busy}>
              Sí, eliminar
            </Button>
          </div>
        </div>
      ) : (
        <>
          {status === 'scheduled' && (
            <div className={styles.main}>
              <Button
                primary
                className={styles.grow}
                onClick={() => run(() => onStatus('completed'))}
                disabled={busy}
              >
                Completar
              </Button>
            </div>
          )}

          <div className={styles.more}>
            {status === 'scheduled' && (
              <>
                <button className={styles.link} onClick={() => run(() => onStatus('no_show'))} disabled={busy}>
                  Ausente
                </button>
                <button className={styles.link} onClick={() => run(() => onStatus('cancelled'))} disabled={busy}>
                  Cancelar turno
                </button>
              </>
            )}
            {status === 'completed' && (
              <button className={styles.link} onClick={() => run(() => onStatus('scheduled'))} disabled={busy}>
                Volver a agendado
              </button>
            )}
            <button
              className={`${styles.link} ${styles.danger}`}
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
            >
              <Icon name="trash" size={16} />
              Eliminar
            </button>
          </div>
        </>
      )}
    </div>
  )
}