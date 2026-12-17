import { Link } from 'react-router-dom'
import { APP_VERSION } from '../../lib/app'
import { LOGOS } from '../../lib/logos'
import { SUPPORT } from '../../lib/support'
import Icon from '../ui/Icon'
import styles from './Footer.module.css'

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.bar}>
        <Link to="/" className={styles.logo} aria-label="Barber Manager, ir al inicio">
          <img src={LOGOS.dark} alt="Barber Manager" />
        </Link>

        <p className={styles.tag}>Tu barbería, mejor organizada</p>

        <nav className={styles.links} aria-label="Enlaces del sitio">
          <Link to="/soporte">Ayuda</Link>
          <Link to="/soporte">Soporte</Link>
          <Link to="/terminos">Términos y condiciones</Link>
          <Link to="/privacidad">Política de privacidad</Link>
        </nav>

        <div className={styles.end}>
          <span className={styles.ver}>v{APP_VERSION}</span>
          <Link to="/soporte" className={styles.ico} aria-label="Información y ayuda">
            <Icon name="info" size={22} />
          </Link>
          <a href={`mailto:${SUPPORT.email}`} className={styles.ico} aria-label="Escribinos por correo">
            <Icon name="mail" size={22} />
          </a>
        </div>
      </div>

      <p className={styles.copy}>
        © {new Date().getFullYear()} Barber Manager. Todos los derechos reservados.
      </p>
    </footer>
  )
}