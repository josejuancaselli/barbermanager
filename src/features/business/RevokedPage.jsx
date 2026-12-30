import { useAuth } from '../../context/AuthContext'
import { LOGOS } from '../../lib/logos'
import styles from '../auth/AuthPage.module.css'

export default function RevokedPage() {
  const { logout } = useAuth()

  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <img className={styles.logo} src={LOGOS.dark} alt="Barber Manager" />
        <h1>Sin acceso</h1>
        <p className={styles.info}>Tu acceso a la barbería fue quitado. Consultá con el administrador.</p>
        <button className={`${styles.btn} ${styles.primary}`} onClick={logout}>
          Cerrar sesión
        </button>
      </div>
    </div>
  )
}