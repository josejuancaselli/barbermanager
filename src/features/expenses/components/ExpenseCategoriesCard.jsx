import { useEffect, useState } from 'react'
import Button from '../../../components/ui/Button'
import CardHead from '../../../components/ui/CardHead'
import Icon from '../../../components/ui/Icon'
import Modal from '../../../components/ui/Modal'
import { useBusiness } from '../../../context/BusinessContext'
import {
  createExpenseCategory,
  deleteExpenseCategory,
  listExpenseCategories,
  updateExpenseCategory,
} from '../api'
import styles from './ExpenseCategoriesCard.module.css'

// Íconos que se pueden elegir para un concepto
const ICONS = ['tag', 'wallet', 'cash', 'card', 'users', 'building', 'scissors', 'bolt', 'phoneMobile', 'laptop', 'file', 'gift']

function CategoryForm({ category, onSave, onCancel }) {
  const [name, setName] = useState(category.name ?? '')
  const [description, setDescription] = useState(category.description ?? '')
  const [icon, setIcon] = useState(category.icon ?? 'tag')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setError('Ingresá el nombre.')
    setSaving(true)
    setError('')
    try {
      await onSave({ name: name.trim(), description: description.trim(), icon })
    } catch {
      setError('No se pudo guardar. Intentá de nuevo.')
      setSaving(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>
        Nombre
        <input
          className={styles.input}
          value={name}
          maxLength={40}
          placeholder="Ej.: Sueldos"
          autoFocus
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className={styles.field}>
        Descripción (opcional)
        <input
          className={styles.input}
          value={description}
          maxLength={80}
          placeholder="Ej.: Pago mensual al personal"
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <div className={styles.field} role="group" aria-label="Ícono">
        Ícono
        <div className={styles.icons}>
          {ICONS.map((n) => (
            <button
              type="button"
              key={n}
              className={`${styles.iconBtn} ${icon === n ? styles.iconOn : ''}`}
              aria-pressed={icon === n}
              aria-label={n}
              onClick={() => setIcon(n)}
            >
              <Icon name={n} size={20} />
            </button>
          ))}
        </div>
      </div>
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.actions}>
        <Button type="button" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button primary type="submit" disabled={saving}>
          Guardar
        </Button>
      </div>
    </form>
  )
}

// Tarjeta de Configuración: conceptos de egreso del negocio. Inicio y Caja los ofrecen al cargar un egreso.
export default function ExpenseCategoriesCard() {
  const { business } = useBusiness()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [editing, setEditing] = useState(null) // null: cerrado, {}: nuevo, {id, ...}: existente
  const [confirming, setConfirming] = useState(null)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    listExpenseCategories(business.id)
      .then((list) => {
        setItems(list)
        setLoading(false)
      })
      .catch(() => {
        setLoadError(true)
        setLoading(false)
      })
  }, [business.id])

  const save = async (data) => {
    if (editing.id) {
      await updateExpenseCategory(business.id, editing.id, data)
      setItems((list) => list.map((c) => (c.id === editing.id ? { ...c, ...data } : c)))
    } else {
      const created = await createExpenseCategory(business.id, data)
      setItems((list) => [...list, { id: created.id, ...data }])
    }
    setEditing(null)
  }

  const remove = async () => {
    setActionError('')
    try {
      await deleteExpenseCategory(business.id, confirming.id)
      setItems((list) => list.filter((c) => c.id !== confirming.id))
      setConfirming(null)
    } catch {
      setActionError('No se pudo eliminar. Intentá de nuevo.')
    }
  }

  const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name, 'es'))

  return (
    <section className={styles.card}>
      <CardHead
        icon="tag"
        title="Conceptos de egreso"
        sub="Administrá las categorías de tus gastos (sueldos, proveedores, alquiler, etc.)"
      >
        <Button primary onClick={() => setEditing({})} disabled={loadError}>
          <Icon name="plus" size={18} /> Nuevo concepto
        </Button>
      </CardHead>

      <div className={styles.list}>
        {loading && <p className={styles.empty}>Cargando...</p>}
        {loadError && <p className={styles.empty}>No se pudieron cargar los conceptos.</p>}
        {!loading && !loadError && sorted.length === 0 && (
          <p className={styles.empty}>
            Todavía no cargaste conceptos. Agregalos para elegirlos al registrar un egreso.
          </p>
        )}
        {sorted.map((c) => (
          <div className={styles.row} key={c.id}>
            <span className={styles.tile}>
              <Icon name={c.icon || 'tag'} size={20} />
            </span>
            <div className={styles.text}>
              <strong className={styles.name}>{c.name}</strong>
              {c.description && <small>{c.description}</small>}
            </div>
            <div className={styles.rowActions}>
              <Button onClick={() => setEditing(c)}>
                <Icon name="pencil" size={16} /> Editar
              </Button>
              <Button
                onClick={() => {
                  setActionError('')
                  setConfirming(c)
                }}
              >
                <Icon name="trash" size={16} /> Eliminar
              </Button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <Modal
          title={editing.id ? 'Editar concepto' : 'Nuevo concepto'}
          icon="tag"
          sheet
          onClose={() => setEditing(null)}
        >
          <CategoryForm category={editing} onSave={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {confirming && (
        <Modal title="Eliminar concepto" icon="trash" sheet onClose={() => setConfirming(null)}>
          <p className={styles.confirmText}>
            ¿Eliminar <b>{confirming.name}</b>? Los egresos ya registrados no se modifican.
          </p>
          {actionError && <p className={styles.error}>{actionError}</p>}
          <div className={styles.actions}>
            <Button onClick={() => setConfirming(null)}>Cancelar</Button>
            <Button danger onClick={remove}>
              Eliminar
            </Button>
          </div>
        </Modal>
      )}
    </section>
  )
}