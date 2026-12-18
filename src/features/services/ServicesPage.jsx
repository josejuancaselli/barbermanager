import { useEffect, useState } from 'react'
import { useBusiness } from '../../context/BusinessContext'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import ServiceDetail from './components/ServiceDetail'
import ServiceForm from './components/ServiceForm'
import OthersSection from '../products/components/OthersSection'
import { formatDuration, formatMoney } from '../../utils/format'
import { listServices, createService, updateService, deleteService } from './api'
import styles from './ServicesPage.module.css'

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const FILTERS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
]

export default function ServicesPage() {
  const { business } = useBusiness()
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('active')
  const [selectedId, setSelectedId] = useState(null)
  const [editing, setEditing] = useState(null) // null: cerrado, {}: nuevo, {id, ...}: existente
  const [confirming, setConfirming] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    listServices(business.id).then((list) => {
      setServices(list)
      setLoading(false)
    })
  }, [business.id])

  const patch = async (id, data) => {
    await updateService(business.id, id, data)
    setServices((ss) => ss.map((s) => (s.id === id ? { ...s, ...data } : s)))
  }

  const save = async (data) => {
    if (editing.id) {
      await patch(editing.id, data)
    } else {
      const ref = await createService(business.id, data)
      setServices((ss) => [...ss, { id: ref.id, ...data, active: true }])
      setSelectedId(ref.id)
    }
    setEditing(null)
  }

  const remove = async () => {
    try {
      await deleteService(business.id, confirming.id)
      setServices((ss) => ss.filter((s) => s.id !== confirming.id))
      setSelectedId(null)
      setConfirming(null)
    } catch {
      setDeleteError('No se pudo eliminar. Intentá de nuevo.')
    }
  }

  const q = norm(search.trim())
  const visible = services
    .filter((s) => filter === 'all' || (filter === 'active') === s.active)
    .filter((s) => norm(s.name).includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  const selected = services.find((s) => s.id === selectedId)
  const activeCount = services.filter((s) => s.active).length

  return (
    <>
      <div className={styles.top}>
        <div className={styles.titleWrap}>
          <div className={styles.titleIcon}>
            <Icon name="scissors" size={26} />
          </div>
          <div>
            <h1>Servicios</h1>
            <p className={styles.sub}>Gestioná los servicios de tu barbería</p>
          </div>
        </div>
        <div className={styles.desktopAdd}>
          <Button primary onClick={() => setEditing({})}>
            <Icon name="plus" size={18} /> Nuevo servicio
          </Button>
        </div>
      </div>

      <div className={styles.bar}>
        <label className={styles.searchWrap}>
          <Icon name="search" />
          <input
            className={styles.search}
            type="search"
            aria-label="Buscar servicio"
            placeholder="Buscar servicio..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>

        <div className={styles.desktopSelect}>
          <Select
            variant="toolbar"
            label="Filtrar servicios"
            value={filter}
            onChange={setFilter}
            options={FILTERS}
          />
        </div>

        <div className={styles.mobilePills} role="group" aria-label="Filtrar servicios">
          {FILTERS.map((item) => {
            const active = filter === item.value
            return (
              <button
                key={item.value}
                type="button"
                className={`${styles.pillFilter} ${active ? styles.pillFilterActive : ''}`}
                aria-pressed={active}
                onClick={() => setFilter(item.value)}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      {!loading && (
        <p className={styles.count}>
          {activeCount} {activeCount === 1 ? 'servicio activo' : 'servicios activos'}
        </p>
      )}

      <div className={`${styles.layout} ${selected ? styles.hasSel : ''}`}>
        <div className={styles.list}>
          {loading && <p className={styles.empty}>Cargando...</p>}
          {!loading && visible.length === 0 && <p className={styles.empty}>No hay servicios para mostrar.</p>}
          {visible.map((s) => (
            <button
              key={s.id}
              className={`${styles.row} ${s.id === selectedId ? styles.sel : ''}`}
              onClick={() => setSelectedId(s.id)}
            >
              <span className={styles.ico}>
                <Icon name="scissors" size={22} />
              </span>
              <span className={styles.main}>
                <span className={styles.name}>{s.name}</span>
                <span className={styles.meta}>
                  <Icon name="tag" size={14} />
                  <span>
                    {formatMoney(s.price)}
                    {s.duration ? ` · ${formatDuration(s.duration)}` : ''}
                  </span>
                </span>
              </span>
              <span className={`${styles.pill} ${s.active ? '' : styles.off}`}>
                {s.active ? 'Activo' : 'Inactivo'}
              </span>
              <Icon name="chevronRight" size={18} />
            </button>
          ))}
        </div>

        <div className={styles.detail}>
          {selected ? (
            <ServiceDetail
              service={selected}
              onEdit={() => setEditing(selected)}
              onToggle={async () => {
                await patch(selected.id, { active: !selected.active })
                setSelectedId(null)
              }}
              onDelete={() => {
                setDeleteError('')
                setConfirming(selected)
              }}
              onBack={() => setSelectedId(null)}
            />
          ) : (
            <p className={styles.placeholder}>Seleccioná un servicio para ver su ficha.</p>
          )}
        </div>
      </div>

      <div className={styles.mobileAdd}>
        <Button primary onClick={() => setEditing({})}>
          <Icon name="plus" size={18} /> Nuevo servicio
        </Button>
      </div>

        <OthersSection />

      {editing && (
        <Modal title={editing.id ? 'Editar servicio' : 'Nuevo servicio'} onClose={() => setEditing(null)}>
          <ServiceForm service={editing} onSave={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {confirming && (
        <Modal title="Eliminar servicio" onClose={() => setConfirming(null)}>
          <p className={styles.confirmText}>
            ¿Eliminar <b>{confirming.name}</b>? Esta acción no se puede deshacer.
          </p>
          {deleteError && <p className={styles.error}>{deleteError}</p>}
          <div className={styles.confirmActions}>
            <Button onClick={() => setConfirming(null)}>Cancelar</Button>
            <Button danger onClick={remove}>
              Eliminar
            </Button>
          </div>
        </Modal>
      )}
    </>
  )
}