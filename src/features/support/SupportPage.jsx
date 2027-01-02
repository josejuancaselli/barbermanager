import Icon from '../../components/ui/Icon'
import { SUPPORT } from '../../lib/support'
import styles from './SupportPage.module.css'

export default function SupportPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.titleIcon}>
          <Icon name="support" size={26} />
        </span>
        <div>
          <h1>Soporte</h1>
          <p className={styles.lead}>¿Tenés una duda o algo no funciona? Escribinos o llamanos.</p>
        </div>
      </header>

      <div className={styles.cards}>
        <a className={styles.card} href={`mailto:${SUPPORT.email}`}>
          <span className={styles.ico}>
            <Icon name="file" size={22} />
          </span>
          <span className={styles.label}>Correo electrónico</span>
          <strong>{SUPPORT.email}</strong>
        </a>

        <a className={styles.card} href={`tel:${SUPPORT.phone}`}>
          <span className={styles.ico}>
            <Icon name="phone" size={22} />
          </span>
          <span className={styles.label}>Teléfono</span>
          <strong>{SUPPORT.phoneLabel}</strong>
        </a>

        <div className={styles.card}>
          <span className={styles.ico}>
            <Icon name="clock" size={22} />
          </span>
          <span className={styles.label}>Horario de atención</span>
          <strong>{SUPPORT.hours}</strong>
        </div>
      </div>
    </div>
  )
}