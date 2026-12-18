import { useState } from 'react'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { useBusiness } from '../../../context/BusinessContext'
import { toDateStr } from '../../agenda/time'
import { METHODS, addMovement } from '../api'
import styles from './QuickMovement.module.css'

// Conceptos fijos de egreso (a futuro, configurables).
const EXPENSE = ['Proveedores', 'Sueldos', 'Otro']

// Caja express: ingresos que no son cortes y egresos, en pocos toques.
// `products`: artículos activos de "Otros" (Servicios). Son los conceptos de ingreso, más un "Otro" fijo.
export default function QuickMovement({ products = [], onSaved, onCancel }) {
  const { business } = useBusiness()
  const [type, setType] = useState('income')
  const [amount, setAmount] = useState('')
  const [choice, setChoice] = useState('') // clave del concepto elegido
  const [method, setMethod] = useState('cash')
  const [note, setNote] = useState('')
  const [showNote, setShowNote] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const options =
    type === 'income'
      ? [
          ...products
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name, 'es'))
            .map((p) => ({ key: p.id, label: p.name, price: p.price })),
          { key: 'other', label: 'Otro' },
        ]
      : EXPENSE.map((label) => ({ key: label, label }))

  const changeType = (t) => {
    setType(t)
    setChoice('')
    setError('')
  }

  // Al elegir un artículo, el monto se completa con su precio (se puede cambiar).
  const pick = (option) => {
    setChoice(option.key)
    if (option.price) setAmount(String(option.price))
  }

  const submit = async (e) => {
    e.preventDefault()
    const value = Number(amount)
    const selected = options.find((o) => o.key === choice)
    if (!value) return setError('Ingresá el monto.')
    if (!selected) return setError('Elegí un concepto.')
    setError('')
    setSaving(true)
    try {
      const movement = await addMovement(business.id, {
        type,
        amount: value,
        category: selected.label,
        method,
        note: note.trim(),
        date: toDateStr(new Date()),
      })
      onSaved(movement)
    } catch {
      setSaving(false)
      setError('No se pudo guardar el movimiento. Probá de nuevo.')
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <div className={styles.seg} role="group" aria-label="Tipo de movimiento">
        <button
          type="button"
          className={type === 'income' ? styles.on : ''}
          aria-pressed={type === 'income'}
          onClick={() => changeType('income')}
        >
          Ingreso
        </button>
        <button
          type="button"
          className={type === 'expense' ? styles.on : ''}
          aria-pressed={type === 'expense'}
          onClick={() => changeType('expense')}
        >
          Egreso
        </button>
      </div>

      <label className={styles.money}>
        <span>$</span>
        <input
          value={amount ? Number(amount).toLocaleString('es-AR') : ''}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
          inputMode="numeric"
          placeholder="0"
          aria-label="Monto"
          autoFocus
        />
      </label>

      <div className={styles.chips} role="group" aria-label="Concepto">
        {options.map((o) => (
          <button
            type="button"
            key={o.key}
            className={choice === o.key ? styles.on : ''}
            aria-pressed={choice === o.key}
            onClick={() => pick(o)}
          >
            {o.label}
          </button>
        ))}
      </div>
      {type === 'income' && products.length === 0 && (
        <p className={styles.hint}>Cargá tus artículos en Servicios → Otros para verlos acá.</p>
      )}

      <div className={styles.chips} role="group" aria-label="Método de pago">
        {METHODS.map((m) => (
          <button
            type="button"
            key={m.value}
            className={method === m.value ? styles.on : ''}
            aria-pressed={method === m.value}
            onClick={() => setMethod(m.value)}
          >
            {m.label}
          </button>
        ))}
      </div>

      {showNote ? (
        <input
          className={styles.note}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nota (opcional)"
          aria-label="Nota"
          maxLength={120}
        />
      ) : (
        <button type="button" className={styles.noteBtn} onClick={() => setShowNote(true)}>
          Agregar nota
        </button>
      )}

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.foot}>
        <button type="button" className={styles.cancel} onClick={onCancel} disabled={saving}>
          Cancelar
        </button>
        <Button primary type="submit" disabled={saving}>
          <Icon name="check" size={18} />
          {saving ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </form>
  )
}