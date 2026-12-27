import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useBusiness } from '../../context/BusinessContext'
import Button from '../../components/ui/Button'
import CardHead from '../../components/ui/CardHead'
import Icon from '../../components/ui/Icon'
import BarbersCard from '../barbers/components/BarbersCard'
import ExpenseCategoriesCard from '../expenses/components/ExpenseCategoriesCard'
import AccountDrawer from './components/AccountDrawer'
import HoursCard from './components/HoursCard'
import styles from './SettingsPage.module.css'

export default function SettingsPage() {
  const { user } = useAuth()
  const { business, renameBusiness } = useBusiness()
  const [name, setName] = useState(null) // null: no se está editando
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [account, setAccount] = useState(false)

  const save = async (e) => {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    setSaving(true)
    setError('')
    try {
      if (clean !== business.name) await renameBusiness(clean)
      setName(null)
    } catch {
      setError('No se pudo guardar el nombre. Intentá de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Configuración</h1>
          <p className={styles.sub}>Gestión de negocio, barberos, horarios y categorías de gastos</p>
        </div>
        <div className={styles.headRight}>
          {/* PLACEHOLDER: falta guardar y mostrar la fecha del último cambio. */}
          <div className={styles.saved}>
            <Icon name="bolt" size={18} />
            <div>
              <strong>Guardado automáticamente</strong>
              <small>Último cambio: —</small>
            </div>
          </div>
          <Button onClick={() => setAccount(true)}>Ver cuenta</Button>
        </div>
      </header>

      <div className={styles.grid}>
        <div className={styles.col}>
          <section className={styles.card}>
            <CardHead icon="building" title="Negocio">
              {name === null && (
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => {
                    setError('')
                    setName(business.name)
                  }}
                >
                  Editar perfil
                </button>
              )}
            </CardHead>

            {name === null ? (
              <div className={styles.biz}>
                <div className={styles.bizInfo}>
                  <strong className={styles.bizName}>{business.name}</strong>
                  <span className={styles.muted}>Nombre del local</span>
                  <div className={styles.owner}>
                    <strong>{user.email}</strong>
                    <span className={styles.pill}>Administrador</span>
                  </div>
                  <span className={styles.muted}>Cuenta / Propietario</span>
                  {/* PLACEHOLDER: plan y país todavía no existen como datos. */}
                  <dl className={styles.meta}>
                    <div>
                      <dt>Plan</dt>
                      <dd>Barber Manager Pro</dd>
                    </div>
                    <div>
                      <dt>País</dt>
                      <dd>Argentina</dd>
                    </div>
                  </dl>
                </div>
                {/* PLACEHOLDER: logo del negocio (requiere Storage / plan Blaze). */}
                <div className={styles.logo}>
                  <span className={styles.logoCircle}>
                    <Icon name="scissors" size={34} />
                  </span>
                  <button type="button" className={styles.logoEdit} title="Próximamente" aria-label="Cambiar logo">
                    <Icon name="pencil" size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <form className={styles.nameRow} onSubmit={save}>
                <input
                  className={styles.input}
                  aria-label="Nombre del negocio"
                  value={name}
                  maxLength={60}
                  autoFocus
                  onChange={(e) => setName(e.target.value)}
                />
                <Button type="button" disabled={saving} onClick={() => setName(null)}>
                  Cancelar
                </Button>
                <Button primary type="submit" disabled={saving || !name.trim()}>
                  Guardar
                </Button>
              </form>
            )}
            {error && <span className={styles.error}>{error}</span>}
          </section>

          <HoursCard />

          <BarbersCard />
        </div>

        <div className={`${styles.col} ${styles.stretch}`}>
          <ExpenseCategoriesCard />
        </div>
      </div>

      {account && <AccountDrawer onClose={() => setAccount(false)} />}
    </div>
  )
}