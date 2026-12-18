import { useState } from 'react'
import Avatar from '../../../components/ui/Avatar'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { formatDuration, formatMoney } from '../../../utils/format'
import { normalizeStatus } from '../../agenda/status'
import { fmtTime } from '../../agenda/time'
import styles from './TurnoCard.module.css'

// mode 'now': turno de este momento (Iniciar / Cobrar / Cancelar).
// mode 'next': próximo turno (solo Cancelar y Editar: todavía no es su hora).
export default function TurnoCard({ mode, appointment: a, color, busy, onStart, onCharge, onCancel, onEdit }) {
  const [confirmCancel, setConfirmCancel] = useState(false)

  const started = normalizeStatus(a.status) === 'in_progress'
  const next = mode === 'next'
  const tag = next ? 'Próximo' : started ? 'En curso' : 'Por iniciar'
  const tagClass = next ? styles.tagNext : started ? styles.tagCurrent : styles.tagDue
  const who = a.clientName || (a.type === 'express' ? 'Turno express' : 'Sin nombre')

  return (
    <article className={styles.card} style={{ '--bc': color }}>
      <div className={styles.head}>
        <Avatar name={a.clientName || '?'} size={44} />
        <div className={styles.who}>
          <strong>{who}</strong>
          {a.clientPhone && (
            <span>
              <Icon name="phone" size={14} />
              {a.clientPhone}
            </span>
          )}
        </div>
        <span className={`${styles.tag} ${tagClass}`}>{tag}</span>
      </div>

      <ul className={styles.info}>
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
              <i className={styles.dot} />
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

      {confirmCancel ? (
        <div className={styles.confirm}>
          <p>¿Cancelar este turno? Queda registrado como cancelado.</p>
          <div className={styles.actions}>
            <Button onClick={() => setConfirmCancel(false)} disabled={busy}>
              Volver
            </Button>
            <Button danger onClick={onCancel} disabled={busy}>
              Sí, cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.actions}>
          <Button danger onClick={() => setConfirmCancel(true)} disabled={busy}>
            <Icon name="close" size={16} />
            Cancelar
          </Button>
          {next ? (
            <Button onClick={onEdit} disabled={busy}>
              <Icon name="pencil" size={16} />
              Editar
            </Button>
          ) : started ? (
            <Button primary onClick={onCharge} disabled={busy}>
              <Icon name="dollar" size={16} />
              Cobrar
            </Button>
          ) : (
            <Button primary onClick={onStart} disabled={busy}>
              <Icon name="bolt" size={16} />
              Iniciar
            </Button>
          )}
        </div>
      )}
    </article>
  )
}