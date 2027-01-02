import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { formatMoney } from '../../../utils/format'
import { METHOD_LABEL } from '../api'
import styles from './MovementDetail.module.css'

export default function MovementDetail({ movement: m, barber, author, date, onDelete }) {
  const income = m.type === 'income'
  // Solo se muestran los datos que el movimiento tiene
  const rows = [
    ['Fecha', date],
    ['Medio', income && METHOD_LABEL[m.method]],
    ['Cliente', income && m.clientName],
    ['Barbero', barber],
    ['Cargó', author],
    ['Origen', m.source === 'appointment' ? 'Cobro de un turno' : 'Carga manual'],
    ['Nota', m.note],
  ].filter(([, value]) => value)

  return (
    <div className={styles.detail}>
      <div className={styles.total}>
        <strong className={income ? styles.up : styles.down}>
          {income ? '+' : '-'}
          {formatMoney(m.amount || 0)}
        </strong>
        <span>{m.category || 'Sin concepto'}</span>
      </div>

      <dl className={styles.data}>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <Button danger onClick={onDelete}>
        <Icon name="trash" size={17} /> Eliminar movimiento
      </Button>
    </div>
  )
}