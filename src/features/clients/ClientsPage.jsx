import { useState } from 'react'
import Avatar from '../../components/ui/Avatar'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import ClientDetail from './components/ClientDetail'
import ClientForm from './components/ClientForm'
import { useClients } from './ClientsContext'
import styles from './ClientsPage.module.css'

const RECENT = 10 // clientes que se muestran con el buscador vacío
const MAX_RESULTS = 30

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const FILTERS = [
  { value: 'active', label: 'Activos' },
  { value: 'archived', label: 'Archivados' },
  { value: 'all', label: 'Todos' },
]

export default function ClientsPage() {
  const { clients, loading, add, patch } = useClients()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('active')
  const [selectedId, setSelectedId] = useState(null)
  const [editing, setEditing] = useState(null) // null: cerrado, {}: nuevo, {id, ...}: existente

  const save = async (data) => {
    if (editing.id) {
      await patch(editing.id, data)
    } else {
      const created = await add(data)
      setSelectedId(created.id)
    }
    setEditing(null)
  }

  const q = norm(search.trim())
  const digits = search.replace(/\D/g, '')
  const base = clients.filter((c) => filter === 'all' || (filter === 'active') === c.active)
  const searching = q !== ''
  const found = searching
    ? base
        .filter(
          (c) =>
            norm(c.name).includes(q) ||
            (digits && (c.phone ?? '').replace(/\D/g, '').includes(digits))
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    : [...base].sort((a, b) => b.createdAt - a.createdAt)
  const visible = found.slice(0, searching ? MAX_RESULTS : RECENT)

  const selected = clients.find((c) => c.id === selectedId)

  const kpis = [
    { key: 'count', icon: 'users', value: clients.filter((c) => c.active).length, label: 'Clientes registrados' },
    { key: 'week', icon: 'calendar', value: '—', label: 'Última semana' },
    { key: 'avg', icon: 'star', value: '—', label: 'Visitas promedio' },
    { key: 'spent', icon: 'dollar', value: '—', label: 'Total gastado' },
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

        <div className={styles.desktopSelect}>
          <Select
            variant="toolbar"
            label="Filtrar clientes"
            value={filter}
            onChange={setFilter}
            options={FILTERS}
          />
        </div>

        <div className={styles.mobilePills} role="group" aria-label="Filtrar clientes">
          {FILTERS.map((item) => {
            const active = filter === item.value
            return (
              <button
                key={item.value}
                type="button"
                className={`${styles.pill} ${active ? styles.pillActive : ''}`}
                aria-pressed={active}
                onClick={() => setFilter(item.value)}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className={styles.kpis}>
        {kpis.map((k) => (
          <div key={k.label} className={styles.kpi}>
            <div className={`${styles.kicon} ${styles[`kicon_${k.key}`]}`}>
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
          {!loading && (
            <p className={styles.caption}>
              {!searching
                ? 'Últimos clientes cargados'
                : found.length > MAX_RESULTS
                  ? `Mostrando ${MAX_RESULTS} resultados: afiná la búsqueda`
                  : `${found.length} resultado${found.length === 1 ? '' : 's'}`}
            </p>
          )}
          {!loading && visible.length === 0 && (
            <p className={styles.empty}>
              {searching ? 'No hay clientes para mostrar.' : 'Todavía no cargaste clientes.'}
            </p>
          )}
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