import { useEffect } from 'react'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { useAuth } from '../../../context/AuthContext'
import { APP_VERSION } from '../../../lib/app'
import styles from './AccountDrawer.module.css'

const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

// PLACEHOLDER: todo lo marcado con SOON está dibujado pero todavía no tiene función ni datos reales.
const SOON = { title: 'Próximamente' }

// Panel lateral "Mi cuenta" (se abre desde "Ver cuenta" en Configuración).
export default function AccountDrawer({ onClose }) {
  const { user, logout } = useAuth()
  const userName = user.displayName || user.email

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className={styles.overlay}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label="Mi cuenta">
        <header className={styles.head}>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar">
            <Icon name="close" size={20} />
          </button>
          <div>
            <div className={styles.titleRow}>
              <h2>Mi cuenta</h2>
              <span className={styles.badge}>Administrador</span>
            </div>
            <p>Gestioná tus datos personales, plan y seguridad</p>
          </div>
        </header>

        <div className={styles.body}>
          <section className={styles.profile}>
            <div className={styles.avatarWrap}>
              <span className={styles.avatar}>{initials(userName)}</span>
              <button type="button" className={styles.avatarEdit} {...SOON} aria-label="Cambiar foto">
                <Icon name="pencil" size={13} />
              </button>
            </div>
            <div className={styles.who}>
              <strong>{userName}</strong>
              <div className={styles.mail}>
                <span>{user.email}</span>
                {user.emailVerified && (
                  <span className={styles.verified}>
                    <Icon name="check" size={13} /> Verificado
                  </span>
                )}
              </div>
              <span className={styles.muted}>Propietario / Administrador</span>
              <Button className={styles.editBtn} {...SOON}>
                <Icon name="pencil" size={15} /> Editar datos personales
              </Button>
            </div>
          </section>

          <section className={styles.section}>
            <h3 className={styles.label}>
              <Icon name="card" size={15} /> Plan y facturación
            </h3>
            <div className={styles.plan}>
              <div className={styles.planTop}>
                <strong>Barber Manager Pro</strong>
                <span className={styles.ok}>Activo</span>
                <span className={styles.ok}>
                  <i /> Renovación automática
                </span>
              </div>
              <div className={styles.planMid}>
                <b>$ 14.500 / mes</b>
                <span>Próximo cobro: 15 Ene, 2027</span>
              </div>
              <p className={styles.card}>Visa terminada en 4321</p>
              <div className={styles.meter}>
                <i style={{ width: '40%' }} />
              </div>
              <p className={styles.usage}>Barberías: 1/1 • Barberos: 2/5 incluidos</p>
              <div className={styles.planBtns}>
                <Button {...SOON}>Cambiar plan</Button>
                <Button {...SOON}>Ver facturas</Button>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h3 className={styles.label}>
              <Icon name="shield" size={15} /> Seguridad
            </h3>
            <button type="button" className={styles.item} {...SOON}>
              <Icon name="lock" size={18} />
              <span>Cambiar contraseña</span>
              <Icon name="chevronRight" size={18} />
            </button>
            <button type="button" className={styles.item} {...SOON}>
              <Icon name="phoneMobile" size={18} />
              <span>Autenticación en dos pasos (2FA)</span>
              <em>Desactivado</em>
            </button>
            <button type="button" className={styles.item} {...SOON}>
              <Icon name="laptop" size={18} />
              <span>
                Sesiones activas
                <small>Este navegador</small>
              </span>
            </button>
          </section>

          <section className={styles.section}>
            <h3 className={`${styles.label} ${styles.dangerLabel}`}>Zona de peligro</h3>
            <Button className={styles.wide} {...SOON}>
              Cerrar sesión en todos los dispositivos
            </Button>
            <button type="button" className={styles.dangerLink} {...SOON}>
              Pausar o eliminar cuenta
            </button>
          </section>
        </div>

        <footer className={styles.foot}>
          <Button danger onClick={logout}>
            <Icon name="logout" size={18} /> Cerrar sesión
          </Button>
          <span>v{APP_VERSION} · Barber Manager</span>
        </footer>
      </aside>
    </div>
  )
}