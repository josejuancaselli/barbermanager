import { useState } from 'react'
import Button from '../../../components/ui/Button'
import styles from './ClientForm.module.css'

export default function ClientForm({ client = {}, onSave, onArchive, onCancel }) {
  const [form, setForm] = useState({
    name: client.name ?? '',
    phone: client.phone ?? '',
    birthDate: client.birthDate ?? '',
    notes: client.notes ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const run = (fn) => async (e) => {
    e?.preventDefault()
    setSaving(true)
    setError('')
    try {
      await fn()
    } catch {
      setError('No se pudo guardar. Intentá de nuevo.')
      setSaving(false)
    }
  }

  const submit = run(() =>
    onSave({
      name: form.name.trim(),
      phone: form.phone.trim(),
      birthDate: form.birthDate,
      notes: form.notes.trim(),
    })
  )

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>
        Nombre
        <input className={styles.input} value={form.name} onChange={set('name')} required />
      </label>
      <label className={styles.field}>
        Teléfono
        <input className={styles.input} type="tel" value={form.phone} onChange={set('phone')} />
      </label>
      <label className={styles.field}>
        Fecha de nacimiento
        <input className={styles.input} type="date" value={form.birthDate} onChange={set('birthDate')} />
      </label>
      <label className={styles.field}>
        Observaciones
        <textarea className={styles.area} value={form.notes} onChange={set('notes')} />
      </label>
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.actions}>
        {onArchive && (
          <Button type="button" className={styles.left} disabled={saving} onClick={run(onArchive)}>
            {client.active === false ? 'Restaurar' : 'Archivar'}
          </Button>
        )}
        <Button type="button" onClick={onCancel}>
          Cancelar
        </Button>
        <Button primary disabled={saving}>
          Guardar
        </Button>
      </div>
    </form>
  )
}