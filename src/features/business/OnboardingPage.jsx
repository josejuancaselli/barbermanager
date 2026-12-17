import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useBusiness } from '../../context/BusinessContext'
import { LOGOS } from '../../lib/logos'
import styles from '../auth/AuthPage.module.css'

export default function OnboardingPage() {
  const { logout } = useAuth()
  const { createBusiness } = useBusiness()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await createBusiness(name.trim())
    } catch {
      setError('No se pudo crear la barbería. Intentá de nuevo.')
      setSaving(false)
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <img className={styles.logo} src={LOGOS.dark} alt="Barber Manager" />
        <h1>Creá tu barbería</h1>
        <form className={styles.form} onSubmit={submit}>
          <input
            className={styles.input}
            aria-label="Nombre de la barbería"
            placeholder="Nombre de la barbería"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <button className={`${styles.btn} ${styles.primary}`} disabled={saving}>
            {saving ? 'Creando...' : 'Crear barbería'}
          </button>
        </form>
        {error && <p className={styles.error}>{error}</p>}
        <button className={styles.link} onClick={logout}>
          Usar otra cuenta
        </button>
      </div>
    </div>
  )
}