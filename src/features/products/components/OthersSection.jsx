import { useEffect, useState } from 'react'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import Modal from '../../../components/ui/Modal'
import { useBusiness } from '../../../context/BusinessContext'
import { formatMoney } from '../../../utils/format'
import { createProduct, deleteProduct, listProducts, updateProduct } from '../api'
import styles from './OthersSection.module.css'

function ProductForm({ product, onSave, onCancel }) {
  const [name, setName] = useState(product.name ?? '')
  const [price, setPrice] = useState(product.price ? String(product.price) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    const value = Number(price)
    if (!name.trim()) return setError('Ingresá el nombre.')
    if (!value) return setError('Ingresá un precio mayor a 0.')
    setSaving(true)
    setError('')
    try {
      await onSave({ name: name.trim(), price: value })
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
          autoFocus
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className={styles.field}>
        Precio ($)
        <input
          className={styles.input}
          inputMode="numeric"
          placeholder="0"
          value={price ? Number(price).toLocaleString('es-AR') : ''}
          onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
        />
      </label>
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

// Bloque "Otros" al pie de Servicios: artículos que el negocio vende además de los servicios.
// Inicio los usa como conceptos de ingreso en "Ingreso o egreso".
export default function OthersSection() {
  const { business, role } = useBusiness()
  const isOwner = role === 'owner'
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [editing, setEditing] = useState(null) // null: cerrado, {}: nuevo, {id, ...}: existente
  const [confirming, setConfirming] = useState(null)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    listProducts(business.id)
      .then((list) => {
        setProducts(list)
        setLoading(false)
      })
      .catch(() => {
        setLoadError(true)
        setLoading(false)
      })
  }, [business.id])

  const patch = async (id, data) => {
    await updateProduct(business.id, id, data)
    setProducts((list) => list.map((p) => (p.id === id ? { ...p, ...data } : p)))
  }

  const save = async (data) => {
    if (editing.id) {
      await patch(editing.id, data)
    } else {
      const created = await createProduct(business.id, data)
      setProducts((list) => [...list, { id: created.id, ...data }])
    }
    setEditing(null)
  }

  const remove = async () => {
    setActionError('')
    try {
      await deleteProduct(business.id, confirming.id)
      setProducts((list) => list.filter((p) => p.id !== confirming.id))
      setConfirming(null)
    } catch {
      setActionError('No se pudo eliminar. Intentá de nuevo.')
    }
  }

  const sorted = [...products].sort((a, b) => a.name.localeCompare(b.name, 'es'))

  return (
    <section className={styles.section}>
      <div className={styles.head}>
        <h2>Otros</h2>
        {!loading && !loadError && <span className={styles.badge}>{sorted.length}</span>}
      </div>
      <p className={styles.sub}>Artículos que vendés además de los servicios (gaseosas, café, cremas...)</p>

      <div className={styles.list}>
        {loading && <p className={styles.empty}>Cargando...</p>}
        {loadError && <p className={styles.empty}>No se pudieron cargar los artículos.</p>}
        {!loading && !loadError && sorted.length === 0 && (
          <p className={styles.empty}>Todavía no cargaste artículos.</p>
        )}
        {sorted.map((p) => (
          <div className={styles.row} key={p.id}>
            <div className={styles.main}>
              <strong>{p.name}</strong>
              <span>{formatMoney(p.price)}</span>
            </div>
            {isOwner && (
              <div className={styles.rowActions}>
                <button
                  type="button"
                  className={styles.circle}
                  onClick={() => setEditing(p)}
                  aria-label={`Editar ${p.name}`}
                  title="Editar"
                >
                  <Icon name="pencil" size={16} />
                </button>
                <button
                  type="button"
                  className={`${styles.circle} ${styles.circleDanger}`}
                  onClick={() => {
                    setActionError('')
                    setConfirming(p)
                  }}
                  aria-label={`Eliminar ${p.name}`}
                  title="Eliminar"
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {isOwner && (
        <button type="button" className={styles.add} onClick={() => setEditing({})} disabled={loadError}>
          <span className={styles.addIco}>
            <Icon name="plus" size={16} />
          </span>
          Nuevo artículo
        </button>
      )}

      {editing && (
        <Modal
          title={editing.id ? 'Editar artículo' : 'Nuevo artículo'}
          icon="tag"
          sheet
          onClose={() => setEditing(null)}
        >
          <ProductForm product={editing} onSave={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {confirming && (
        <Modal title="Eliminar artículo" icon="trash" sheet onClose={() => setConfirming(null)}>
          <p className={styles.confirmText}>
            ¿Eliminar <b>{confirming.name}</b>? Los movimientos ya registrados no se modifican.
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