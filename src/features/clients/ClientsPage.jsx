import { useEffect, useState } from 'react'
import { useBusiness } from '../../context/BusinessContext'
import Avatar from '../../components/ui/Avatar'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import ClientDetail from './components/ClientDetail'
import ClientForm from './components/ClientForm'
import { listClients, createClient, updateClient } from './api'
import styles from './ClientsPage.module.css'

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function ClientsPage() {
  const { business } = useBusiness()
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('active')
  const [selectedId, setSelectedId] = useState(null)
  const [editing, setEditing] = useState(null) // null: cerrado, {}: nuevo, {id, ...}: existente

  useEffect(() => {
    listClients(business.id).then((list) => {
      setClients(list)
      setLoading(false)
    })
  }, [business.id])

  const patch = async (id, data) => {
    await updateClient(business.id, id, data)
    setClients((cs) => cs.map((c) => (c.id === id ? { ...c, ...data } : c)))
  }

  const save = async (data) => {
    if (editing.id) {
      await patch(editing.id, data)
    } else {
      const ref = await createClient(business.id, data)
      setClients((cs) => [...cs, { id: ref.id, ...data, active: true }])
      setSelectedId(ref.id)
    }
    setEditing(null)
  }

  const q = norm(search.trim())
  const digits = search.replace(/\D/g, '')
  const visible = clients
    .filter((c) => filter === 'all' || (filter === 'active') === c.active)
    .filter(
      (c) =>
        norm(c.name).includes(q) ||
        (digits && (c.phone ?? '').replace(/\D/g, '').includes(digits))
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  const selected = clients.find((c) => c.id === selectedId)

  const kpis = [
    { icon: 'users', value: clients.filter((c) => c.active).length, label: 'Clientes registrados' },
    { icon: 'calendar', value: '—', label: 'Última semana' },
    { icon: 'star', value: '—', label: 'Visitas promedio' },
    { icon: 'dollar', value: '—', label: 'Total gastado' },
  ]

  return (
    <>
      <div className={styles.top}>
        <div>
          <h1>Clientes</h1>
          <p className={styles.sub}>Gestioná la información de tus clientes</p>
        </div>
        <Button primary onClick={() => setEditing({})}>
          <Icon name="plus" size={18} /> Nuevo cliente
        </Button>
      </div>

      <div className={styles.bar}>
        <label className={styles.searchWrap}>
          <Icon name="search" />
          <input
            className={styles.search}
            type="search"
            aria-label="Buscar cliente"
            placeholder="Buscar por nombre o teléfono..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select
          className={styles.filter}
          aria-label="Filtrar clientes"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="active">Activos</option>
          <option value="archived">Archivados</option>
          <option value="all">Todos</option>
        </select>
      </div>

      <div className={styles.kpis}>
        {kpis.map((k) => (
          <div key={k.label} className={styles.kpi}>
            <div className={styles.kicon}>
              <Icon name={k.icon} size={22} />
            </div>
            <div>
              <span className={styles.kv}>{k.value}</span>
              <span className={styles.kl}>{k.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className={`${styles.layout} ${selected ? styles.hasSel : ''}`}>
        <div className={styles.list}>
          {loading && <p className={styles.empty}>Cargando...</p>}
          {!loading && visible.length === 0 && <p className={styles.empty}>No hay clientes para mostrar.</p>}
          {visible.map((c) => (
            <button
              key={c.id}
              className={`${styles.row} ${c.id === selectedId ? styles.sel : ''}`}
              onClick={() => setSelectedId(c.id)}
            >
              <Avatar name={c.name} />
              <span className={styles.main}>
                <span className={styles.name}>
                  {c.name}
                  {!c.active && <span className={styles.tag}>Archivado</span>}
                </span>
                {c.phone && (
                  <span className={styles.phone}>
                    <Icon name="phone" size={14} /> {c.phone}
                  </span>
                )}
                <span className={styles.lastInline}>Última visita: —</span>
              </span>
              <span className={styles.last}>
                Última visita:
                <br />—
              </span>
              <Icon name="chevronRight" size={18} />
            </button>
          ))}
        </div>

        <div className={styles.detail}>
          {selected ? (
            <ClientDetail
              client={selected}
              onEdit={() => setEditing(selected)}
              onArchive={async () => {
                await patch(selected.id, { active: !selected.active })
                setSelectedId(null)
              }}
              onBack={() => setSelectedId(null)}
            />
          ) : (
            <p className={styles.placeholder}>Seleccioná un cliente para ver su ficha.</p>
          )}
        </div>
      </div>

      {editing && (
        <Modal title={editing.id ? 'Editar cliente' : 'Nuevo cliente'} onClose={() => setEditing(null)}>
          <ClientForm client={editing} onSave={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </>
  )
}