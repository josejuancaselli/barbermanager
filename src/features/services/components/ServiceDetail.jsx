import DetailBar from '../../../components/ui/DetailBar'
import Icon from '../../../components/ui/Icon'
import { formatDuration, formatMoney } from '../../../utils/format'
import styles from './ServiceDetail.module.css'

export default function ServiceDetail({ service, onEdit, onDelete, onBack }) {
  return (
    <div>
      <DetailBar title="Servicio" onBack={onBack} />

      <div className={styles.card}>
        <button type="button" className={styles.close} onClick={onBack} aria-label="Cerrar ficha">
          <Icon name="close" size={18} />
        </button>

        <div className={styles.head}>
          <div className={styles.icon}>
            <Icon name="scissors" size={30} />
          </div>
          <h2 className={styles.name}>{service.name}</h2>
        </div>

        <div className={styles.stats}>
          <div className={styles.stat}>
            <Icon name="tag" size={20} />
            <strong>{formatMoney(service.price)}</strong>
            <span>Precio</span>
          </div>
          {service.duration && (
            <div className={styles.stat}>
              <Icon name="clock" size={20} />
              <strong>{formatDuration(service.duration)}</strong>
              <span>Duración</span>
            </div>
          )}
        </div>

        <section className={styles.section}>
          <h3 className={styles.title}>
            <Icon name="list" /> Descripción
          </h3>
          <p className={styles.desc}>{service.description || 'Sin descripción.'}</p>
        </section>

        {onEdit && (
          <div className={styles.actions}>
            <button type="button" className={styles.circle} onClick={onEdit} aria-label="Editar" title="Editar">
              <Icon name="pencil" size={20} />
            </button>
            <button
              type="button"
              className={`${styles.circle} ${styles.circleDanger}`}
              onClick={onDelete}
              aria-label="Eliminar"
              title="Eliminar"
            >
              <Icon name="trash" size={20} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}