import { useState } from 'react'
import Button from '../../../components/ui/Button'
import styles from './BarberForm.module.css'

const MSG = {
  'auth/invalid-email': 'El correo no es válido.',
  'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
  'auth/invalid-credential': 'Ese correo ya tiene cuenta. Para vincularlo escribí su contraseña actual.',
  'auth/too-many-requests': 'Demasiados intentos. Probá más tarde.',
}

export default function AccessForm({ barber, ownEmail, onSave, onCancel }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const clean = email.trim().toLowerCase()
    if (clean === ownEmail?.toLowerCase()) return setError('Ese es tu propio correo.')
    setSaving(true)
    setError('')
    try {
      await onSave(clean, password)
    } catch (err) {
      setSaving(false)
      setError(MSG[err.code] ?? 'No se pudo crear el acceso. Probá de nuevo.')
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <div className={styles.field}>
        <label htmlFor="ac-email">Correo de {barber.name}</label>
        <input id="ac-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
      </div>

      <div className={styles.field}>
        <label htmlFor="ac-pass">Contraseña inicial</label>
        <input
          id="ac-pass"
          type="text"
          autoComplete="off"
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>

      <p className={styles.lbl}>
        Pasale el correo y la contraseña. Antes de entrar tiene que abrir el mail de verificación (revisar spam).
      </p>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.actions}>
        <Button type="button" onClick={onCancel}>
          Cancelar
        </Button>
        <Button primary type="submit" disabled={saving}>
          {saving ? 'Creando…' : 'Crear acceso'}
        </Button>
      </div>
    </form>
  )
}