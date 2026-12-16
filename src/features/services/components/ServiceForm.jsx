import { useState } from 'react'
import Button from '../../../components/ui/Button'
import Dropdown from '../../../components/ui/Dropdown'
import Icon from '../../../components/ui/Icon'
import { formatDuration } from '../../../utils/format'
import DurationMenu from '../../agenda/components/DurationMenu'
import styles from './ServiceForm.module.css'

export default function ServiceForm({ service = {}, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: service.name ?? '',
    description: service.description ?? '',
    price: service.price ?? '',
    duration: service.duration ?? 30,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave({
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number(String(form.price).replace(/\D/g, '')),
        duration: form.duration,
      })
    } catch {
      setError('No se pudo guardar. Intentá de nuevo.')
      setSaving(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>
        Nombre
        <input className={styles.input} value={form.name} onChange={set('name')} required />
      </label>
      <label className={styles.field}>
        Precio ($)
        <input
          className={styles.input}
          inputMode="numeric"
          pattern="[0-9.,]+"
          title="Solo números, por ejemplo 20000 o 20.000"
          value={form.price}
          onChange={set('price')}
          required
        />
      </label>
      <div className={styles.field}>
        Duración
        <Dropdown
          trigger={({ open, toggle }) => (
            <button
              type="button"
              className={`${styles.select} ${open ? styles.open : ''}`}
              onClick={toggle}
              aria-label="Duración"
            >
              <Icon name="clock" size={18} />
              <span>{formatDuration(form.duration)}</span>
              <Icon name="chevronDown" size={18} />
            </button>
          )}
        >
          {(close) => (
            <DurationMenu
              value={form.duration}
              onPick={(d) => {
                setForm({ ...form, duration: d })
                close()
              }}
            />
          )}
        </Dropdown>
      </div>
      <label className={styles.field}>
        Descripción
        <textarea className={styles.area} value={form.description} onChange={set('description')} />
      </label>
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.actions}>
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