import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useBusiness } from '../../context/BusinessContext'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import BarbersCard from '../barbers/components/BarbersCard'

import ExpenseCategoriesCard from '../expenses/components/ExpenseCategoriesCard'
import HoursCard from './components/HoursCard'
import styles from './SettingsPage.module.css'

export default function SettingsPage() {
  const { user } = useAuth()
  const { business, renameBusiness } = useBusiness()
  const [name, setName] = useState(null) // null: no se está editando
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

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
      <h1>Configuración</h1>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2>
            <Icon name="info" /> Negocio
          </h2>
          <dl>
            <dt>Nombre</dt>
            <dd>
              {name === null ? (
                <span className={styles.nameRow}>
                  {business.name}
                  <Button
                    onClick={() => {
                      setError('')
                      setName(business.name)
                    }}
                  >
                    <Icon name="pencil" size={16} /> Editar
                  </Button>
                </span>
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
            </dd>
            <dt>Cuenta</dt>
            <dd>{user.email}</dd>
          </dl>
        </section>

        <HoursCard />

        <BarbersCard />

        <ExpenseCategoriesCard />

        
      </div>
    </div>
  )
}