import { useState } from 'react'
import Button from '../../../components/ui/Button'
import Calendar from '../../../components/ui/Calendar'
import Dropdown from '../../../components/ui/Dropdown'
import Icon from '../../../components/ui/Icon'
import Select from '../../../components/ui/Select'
import { useBusiness } from '../../../context/BusinessContext'
import { formatMoney } from '../../../utils/format'
import { toDateStr } from '../../agenda/time'
import { METHODS, addMovement } from '../api'
import styles from './QuickMovement.module.css'

const byName = (a, b) => a.name.localeCompare(b.name, 'es')
const QUICK = [5000, 10000, 25000]
const dateLabel = (s) => s.split('-').reverse().join('/')

// Caja express: ingresos que no son cortes y egresos, en pocos toques.
// - `products`: artículos de "Otros" (Servicios). Son conceptos de ingreso, más un "Otro" fijo.
// - `expenseCategories`: conceptos de egreso del negocio (Configuración), más un "Otro" fijo.
// - `services`: si se pasan, también son conceptos de ingreso (para cargar un corte olvidado).
// - `showDate`: muestra el campo Fecha (Caja, para cargar movimientos de días anteriores).
// - `initialType`: 'income' | 'expense'.
// - `onTypeChange`: avisa al cambiar de pestaña (el título del modal sigue al tipo).
// - `incomeOnly`: sin pestaña Egreso (Inicio). Los egresos se cargan solo en Caja.
export default function QuickMovement({
  products = [],
  expenseCategories = [],
  services = [],
  showDate = false,
  initialType = 'income',
  incomeOnly = false,
  onTypeChange,
  onSaved,
  onCancel,
}) {
  const { business, role, barberId } = useBusiness()
  const [type, setType] = useState(initialType)
  const [amount, setAmount] = useState('')
  const [choice, setChoice] = useState('') // clave del concepto elegido
  const [method, setMethod] = useState('cash')
  const [date, setDate] = useState(() => toDateStr(new Date()))
  const [note, setNote] = useState('')
  const [showNote, setShowNote] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const options =
    type === 'income'
      ? [
        ...services
          .slice()
          .sort(byName)
          .map((s) => ({ key: `s:${s.id}`, label: s.name, price: s.price })),
        ...products
          .slice()
          .sort(byName)
          .map((p) => ({ key: `p:${p.id}`, label: p.name, price: p.price })),
        { key: 'other', label: 'Otro' },
      ]
      : [
        ...expenseCategories
          .slice()
          .sort(byName)
          .map((c) => ({ key: `e:${c.id}`, label: c.name })),
        { key: 'other', label: 'Otro' },
      ]

  const changeType = (t) => {
    setType(t)
    onTypeChange?.(t)
    setChoice('')
    setError('')
  }

  // Al elegir un servicio o artículo, el monto se completa con su precio (se puede cambiar).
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
    if (date > toDateStr(new Date())) return setError('La fecha no puede ser futura.')
    setError('')
    setSaving(true)
    try {
      const movement = await addMovement(business.id, {
        type,
        amount: value,
        category: selected.label,
        method: type === 'income' ? method : '', // los egresos no llevan medio de pago
        note: note.trim(),
        date,
        // Quién lo cargó: el barbero por su id (Caja muestra su nombre) o el administrador
        ...(role === 'barber' ? { barberId } : type === 'income' && { barberName: 'Administrador' }),
      })
      onSaved(movement)
    } catch {
      setSaving(false)
      setError('No se pudo guardar el movimiento. Probá de nuevo.')
    }
  }

  const chosen = options.find((o) => o.key === choice)
  const conceptField = (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <span className={styles.label}>Concepto</span>
        {chosen && (
          <span className={styles.tagChip}>
            <Icon name="tag" size={13} />
            {chosen.label}
          </span>
        )}
      </div>
      <Select
        label="Concepto"
        placeholder="Elegí uno"
        value={choice}
        onChange={(key) => pick(options.find((o) => o.key === key))}
        options={options.map((o) => ({ value: o.key, label: o.label }))}
      />
    </div>
  )

  return (
    <form className={styles.form} onSubmit={submit}>
      {!incomeOnly && (
        <div className={styles.seg} role="group" aria-label="Tipo de movimiento">
          <button
            type="button"
            className={type === 'income' ? styles.on : ''}
            aria-pressed={type === 'income'}
            onClick={() => changeType('income')}
          >
            <Icon name="trendUp" size={18} />
            Ingreso
          </button>
          <button
            type="button"
            className={type === 'expense' ? styles.on : ''}
            aria-pressed={type === 'expense'}
            onClick={() => changeType('expense')}
          >
            <Icon name="trendDown" size={18} />
            Egreso
          </button>
        </div>
      )}

      <div className={styles.field}>
        <span className={styles.label}>Monto</span>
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
        <div className={styles.quick}>
          {QUICK.map((q) => (
            <button type="button" key={q} onClick={() => setAmount(String((Number(amount) || 0) + q))}>
              + {formatMoney(q)}
            </button>
          ))}
        </div>
      </div>

      {showDate ? (
        <div className={styles.pair}>
          <div className={styles.field}>
            <span className={styles.label}>Fecha</span>
            <Dropdown
              trigger={({ open, toggle }) => (
                <button
                  type="button"
                  className={`${styles.dateBtn} ${open ? styles.open : ''}`}
                  onClick={toggle}
                  aria-label="Fecha"
                >
                  <Icon name="calendar" size={18} />
                  <span>{dateLabel(date)}</span>
                  <Icon name="chevronDown" size={16} />
                </button>
              )}
            >
              {(close) => (
                <Calendar
                  value={date}
                  onSelect={(d) => {
                    setDate(d)
                    close()
                  }}
                />
              )}
            </Dropdown>
          </div>
          {conceptField}
        </div>
      ) : (
        conceptField
      )}
      {type === 'income' && products.length === 0 && services.length === 0 && (
        <p className={styles.hint}>Cargá tus artículos en Servicios → Otros para verlos acá.</p>
      )}
      {type === 'expense' && expenseCategories.length === 0 && (
        <p className={styles.hint}>Cargá tus conceptos en Configuración → Conceptos de egreso para verlos acá.</p>
      )}

      {type === 'income' && (
        <div className={styles.field}>
          <span className={styles.label}>Medio de pago</span>
          <div className={styles.methods} role="group" aria-label="Medio de pago">
            {METHODS.map((m) => (
              <button
                type="button"
                key={m.value}
                className={method === m.value ? styles.on : ''}
                aria-pressed={method === m.value}
                onClick={() => setMethod(m.value)}
              >
                {method === m.value && (
                  <i className={styles.checkBadge}>
                    <Icon name="check" size={12} />
                  </i>
                )}
                <Icon name={m.icon} size={26} />
                {m.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {showNote ? (
        <input
          className={styles.note}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nota u observaciones (opcional)"
          aria-label="Nota"
          maxLength={120}
        />
      ) : (
        <button type="button" className={styles.noteBtn} onClick={() => setShowNote(true)}>
          <Icon name="plus" size={16} />
          Agregar nota u observaciones
        </button>
      )}

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.foot}>
        <Button type="button" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button primary type="submit" disabled={saving}>
          <Icon name="check" size={18} />
          {saving ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </form>
  )
}