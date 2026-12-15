import { useAuth } from '../../context/AuthContext'
import { useBusiness } from '../../context/BusinessContext'
import Icon from '../../components/ui/Icon'
import BarbersCard from '../barbers/components/BarbersCard'
import HoursCard from './components/HoursCard'
import styles from './SettingsPage.module.css'

export default function SettingsPage() {
  const { user } = useAuth()
  const { business } = useBusiness()

  return (
    <div className={styles.page}>
      <h1>Configuración</h1>

      <section className={styles.card}>
        <h2>
          <Icon name="info" /> Negocio
        </h2>
        <dl>
          <dt>Nombre</dt>
          <dd>{business.name}</dd>
          <dt>Cuenta</dt>
          <dd>{user.email}</dd>
        </dl>
      </section>

      <HoursCard />

      <BarbersCard />
    </div>
  )
}