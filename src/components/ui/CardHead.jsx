import Icon from './Icon'
import styles from './CardHead.module.css'

// Encabezado de las tarjetas de Configuración: ícono, título, subtítulo y acciones a la derecha (children).
export default function CardHead({ icon, title, sub, children }) {
  return (
    <header className={styles.head}>
      <span className={styles.icon}>
        <Icon name={icon} size={22} />
      </span>
      <div className={styles.titles}>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </header>
  )
}