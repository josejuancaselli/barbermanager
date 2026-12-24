import { useState } from 'react'
import Avatar from '../../../components/ui/Avatar'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { formatDuration, formatMoney } from '../../../utils/format'
import { STATUS_LABEL, normalizeStatus } from '../status'
import { dayLabel, fmtTime, toDateStr } from '../time'
import styles from './AppointmentDetail.module.css'

export default function AppointmentDetail({ appointment: a, color, onEdit, onDelete, onStart, onCharge }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const status = normalizeStatus(a.status)

  // Misma regla que en Inicio: Iniciar solo en su horario (hoy, entre el inicio y el fin); Cobrar si está en
  // curso o si ya venció sin cerrarse. Un turno futuro todavía no se puede iniciar ni cobrar.
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const today = toDateStr(now)
  const overdue = a.date < today || (a.date === today && a.endMin <= nowMin)
  const canCharge = status === 'in_progress' || (status === 'scheduled' && overdue)
  const canStart = status === 'scheduled' && a.date === today && a.startMin <= nowMin && !overdue

  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setBusy(false)
      setError(
        err?.code === 'state-changed'
          ? 'Ese turno ya cambió desde otro dispositivo. La agenda ya muestra su estado actual.'
          : 'No se pudo completar la acción. Probá de nuevo.'
      )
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
          <p>
            ¿Eliminar este turno? No se puede deshacer.
            {status === 'completed' && (a.paidAmount || 0) > 0 &&
              ` También se elimina su cobro de ${formatMoney(a.paidAmount)} de la caja.`}
          </p>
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
        <div className={styles.actions}>
          {canStart && (
            <Button primary className={styles.main} onClick={() => run(onStart)} disabled={busy}>
              <Icon name="bolt" size={16} />
              Iniciar
            </Button>
          )}
          {canCharge && (
            <Button primary className={styles.main} onClick={onCharge} disabled={busy}>
              <Icon name="dollar" size={16} />
              Cobrar
            </Button>
          )}
          <div className={styles.round}>
            <button type="button" className={styles.circle} onClick={onEdit} disabled={busy} aria-label="Editar">
              <Icon name="pencil" size={20} />
            </button>
            <button
              type="button"
              className={`${styles.circle} ${styles.circleDanger}`}
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
              aria-label="Eliminar"
            >
              <Icon name="trash" size={20} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}