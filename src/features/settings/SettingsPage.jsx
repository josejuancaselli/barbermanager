import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useBusiness } from '../../context/BusinessContext'
import Button from '../../components/ui/Button'
import CardHead from '../../components/ui/CardHead'
import Icon from '../../components/ui/Icon'
import Select from '../../components/ui/Select'
import BarbersCard from '../barbers/components/BarbersCard'
import ExpenseCategoriesCard from '../expenses/components/ExpenseCategoriesCard'
import AccountDrawer from './components/AccountDrawer'
import HoursCard from './components/HoursCard'
import { watchLastChange } from './api'
import styles from './SettingsPage.module.css'

const COUNTRIES = ['Argentina', 'Bolivia', 'Chile', 'Colombia', 'España', 'México', 'Paraguay', 'Perú', 'Uruguay', 'Otro'].map(
  (c) => ({ value: c, label: c })
)

// Plan: por ahora todos usan la prueba; todavía no hay cobro.
const PLAN = 'Prueba'

const p = (n) => String(n).padStart(2, '0')
const lastChangeLabel = (d) => {
  if (!d) return '—'
  const time = `${p(d.getHours())}:${p(d.getMinutes())}`
  return d.toDateString() === new Date().toDateString()
    ? `hoy ${time}`
    : `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${time}`
}

export default function SettingsPage() {
  const { user } = useAuth()
  const { business, updateBusiness } = useBusiness()
  const [form, setForm] = useState(null) // null: no se está editando; { name, country }
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [account, setAccount] = useState(false)
  const [changedAt, setChangedAt] = useState(null)

  // Fecha del último cambio de Configuración (en vivo)
  useEffect(() => watchLastChange(business.id, setChangedAt), [business.id])

  const country = business.country ?? 'Argentina'

  const save = async (e) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) return
    setSaving(true)
    setError('')
    try {
      if (name !== business.name || form.country !== country) {
        await updateBusiness({ name, country: form.country })
      }
      setForm(null)
    } catch {
      setError('No se pudo guardar. Intentá de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBox}>
          <span className={styles.titleIcon}>
            <Icon name="settings" size={26} />
          </span>
          <div>
            <h1>Configuración</h1>
            <p className={styles.sub}>Gestión de negocio, barberos, horarios y categorías de gastos</p>
          </div>
        </div>
        <div className={styles.headRight}>
          <div className={styles.saved}>
            <Icon name="bolt" size={18} />
            <div>
              <strong>Guardado automáticamente</strong>
              <small>Último cambio: {lastChangeLabel(changedAt)}</small>
            </div>
          </div>
          <Button onClick={() => setAccount(true)}>Ver cuenta</Button>
        </div>
      </header>

      <div className={styles.grid}>
        <div className={styles.col}>
          <section className={styles.card}>
            <CardHead icon="building" title="Negocio">
              {form === null && (
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => {
                    setError('')
                    setForm({ name: business.name, country })
                  }}
                >
                  Editar perfil
                </button>
              )}
            </CardHead>

            {form === null ? (
              <div className={styles.biz}>
                <div className={styles.bizInfo}>
                  <strong className={styles.bizName}>{business.name}</strong>
                  <span className={styles.muted}>Nombre del local</span>
                  <div className={styles.owner}>
                    <strong>{user.email}</strong>
                    <span className={styles.pill}>Administrador</span>
                  </div>
                  <span className={styles.muted}>Cuenta / Propietario</span>
                  <dl className={styles.meta}>
                    <div>
                      <dt>Plan</dt>
                      <dd>{PLAN}</dd>
                    </div>
                    <div>
                      <dt>País</dt>
                      <dd>{country}</dd>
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
              <form className={styles.editForm} onSubmit={save}>
                <label className={styles.fieldCol}>
                  Nombre del negocio
                  <input
                    className={styles.input}
                    value={form.name}
                    maxLength={60}
                    autoFocus
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </label>
                <div className={styles.fieldCol}>
                  País
                  <Select
                    label="País"
                    value={form.country}
                    onChange={(v) => setForm((f) => ({ ...f, country: v }))}
                    options={COUNTRIES}
                  />
                </div>
                <div className={styles.editActions}>
                  <Button type="button" disabled={saving} onClick={() => setForm(null)}>
                    Cancelar
                  </Button>
                  <Button primary type="submit" disabled={saving || !form.name.trim()}>
                    Guardar
                  </Button>
                </div>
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