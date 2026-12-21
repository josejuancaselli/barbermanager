import { useState } from 'react'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { formatMoney } from '../../../utils/format'
import { METHODS, METHOD_LABEL } from '../api'
import styles from './ChargeForm.module.css'

// Cobro en dos pasos: 1) método de pago, 2) monto (precargado con el precio del turno).
export default function ChargeForm({ appointment: a, onCharge, onCancel }) {
  const [method, setMethod] = useState(null)
  const [amount, setAmount] = useState(String(a.price || ''))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const who = a.clientName || (a.type === 'express' ? 'Turno express' : 'Sin nombre')

  const submit = async (e) => {
    e.preventDefault()
    const value = Number(amount)
    if (!value) return setError('Ingresá el monto cobrado.')
    setError('')
    setSaving(true)
    try {
      await onCharge({ amount: value, method })
    } catch (err) {
      setSaving(false)
      setError(
        err?.code === 'state-changed'
          ? 'Este turno ya fue cobrado o cancelado desde otro dispositivo. No se registró un segundo cobro.'
          : 'No se pudo registrar el cobro. Probá de nuevo.'
      )
    }
  }

  if (!method) {
    return (
      <div className={styles.box}>
        <p className={styles.step}>Paso 1 de 2 · Método de pago</p>
        <div className={styles.methods}>
          {METHODS.map((m) => (
            <button type="button" key={m.value} onClick={() => setMethod(m.value)}>
              {m.label}
            </button>
          ))}
        </div>
        <div className={styles.foot}>
          <button type="button" className={styles.cancel} onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </div>
    )
  }

  return (
    <form className={styles.box} onSubmit={submit}>
      <p className={styles.step}>Paso 2 de 2 · Monto</p>

      <div className={styles.sum}>
        <strong>{who}</strong>
        <span>
          {a.serviceName || 'Sin servicio'}
          {a.price > 0 && ` · ${formatMoney(a.price)}`}
        </span>
      </div>

      <div className={styles.method}>
        <span>
          Método: <b>{METHOD_LABEL[method]}</b>
        </span>
        <button type="button" onClick={() => setMethod(null)} disabled={saving}>
          Cambiar
        </button>
      </div>

      <label className={styles.money}>
        <span>$</span>
        <input
          value={amount ? Number(amount).toLocaleString('es-AR') : ''}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
          inputMode="numeric"
          placeholder="0"
          aria-label="Monto cobrado"
          autoFocus
        />
        <Icon name="pencil" size={18} />
      </label>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.foot}>
        <button type="button" className={styles.cancel} onClick={onCancel} disabled={saving}>
          Cancelar
        </button>
        <Button primary type="submit" disabled={saving}>
  {saving ? 'Cobrando…' : 'Confirmar cobro'}
</Button>
      </div>
    </form>
  )
}