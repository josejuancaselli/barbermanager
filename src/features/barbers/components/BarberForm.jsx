import { useState } from 'react'
import Button from '../../../components/ui/Button'
import { PALETTE } from '../palette'
import styles from './BarberForm.module.css'

export default function BarberForm({ barber, onSave, onCancel }) {
  const [name, setName] = useState(barber?.name ?? '')
  const [color, setColor] = useState(barber?.color ?? PALETTE[0].hex)
  const [active, setActive] = useState(barber?.active ?? true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setError('Escribí el nombre del barbero.')
    setSaving(true)
    try {
      await onSave({ name: name.trim(), color, active })
    } catch {
      setSaving(false)
      setError('No se pudo guardar. Probá de nuevo.')
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <div className={styles.field}>
        <label htmlFor="bb-name">Nombre</label>
        <input id="bb-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </div>

      <div className={styles.field}>
        <span className={styles.lbl}>Color en la agenda</span>
        <div className={styles.swatches}>
          {PALETTE.map((c) => (
            <button
              type="button"
              key={c.hex}
              className={color === c.hex ? styles.on : ''}
              style={{ background: c.hex }}
              onClick={() => setColor(c.hex)}
              aria-label={c.name}
              aria-pressed={color === c.hex}
            />
          ))}
        </div>
      </div>

      {barber && (
        <label className={styles.check}>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Activo (aparece al crear turnos nuevos)
        </label>
      )}

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.actions}>
        <Button type="button" onClick={onCancel}>
          Cancelar
        </Button>
        <Button primary type="submit" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </form>
  )
}