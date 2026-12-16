import Button from '../../../components/ui/Button'
import DetailBar from '../../../components/ui/DetailBar'
import Icon from '../../../components/ui/Icon'
import { formatDuration, formatMoney } from '../../../utils/format'
import styles from './ServiceDetail.module.css'

export default function ServiceDetail({ service, onEdit, onToggle, onDelete, onBack }) {
  return (
    <div>
      <DetailBar title="Servicio" onBack={onBack} />

      <div className={styles.card}>
        <div className={styles.head}>
          <div className={styles.icon}>
            <Icon name="scissors" size={32} />
          </div>
          <div className={styles.nameRow}>
            <h2 className={styles.name}>{service.name}</h2>
            <span className={`${styles.tag} ${service.active ? '' : styles.off}`}>
              {service.active ? 'Activo' : 'Inactivo'}
            </span>
          </div>
        </div>

        <div className={styles.price}>
          <Icon name="tag" size={22} />
          <strong>{formatMoney(service.price)}</strong>
          <span>Precio</span>
        </div>

        {service.duration && (
          <div className={styles.price}>
            <Icon name="clock" size={22} />
            <strong>{formatDuration(service.duration)}</strong>
            <span>Duración</span>
          </div>
        )}

        <section className={styles.section}>
          <h3 className={styles.title}>
            <Icon name="list" /> Descripción
          </h3>
          <p className={styles.desc}>{service.description || 'Sin descripción.'}</p>
        </section>

        <section className={styles.section}>
          <h3 className={styles.title}>Acciones</h3>
          <div className={styles.actions}>
            <Button onClick={onEdit}>
              <Icon name="pencil" size={16} /> Editar
            </Button>
            <Button onClick={onToggle}>
              <Icon name="info" size={16} /> {service.active ? 'Desactivar' : 'Activar'}
            </Button>
            <Button danger onClick={onDelete}>
              <Icon name="trash" size={16} /> Eliminar
            </Button>
          </div>
        </section>
      </div>
    </div>
  )
}