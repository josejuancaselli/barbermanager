import { useState } from 'react'
import Avatar from '../../components/ui/Avatar'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import SearchBox from '../../components/ui/SearchBox'
import { addDays, toDateStr } from '../agenda/time'

import ClientDetail from './components/ClientDetail'
import ClientForm from './components/ClientForm'
import { useClients } from './ClientsContext'
import styles from './ClientsPage.module.css'

const RECENT = 10 // clientes que se muestran con el buscador vacío
const MAX_RESULTS = 30

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function ClientsPage() {
  const { clients, loading, add, patch, remove } = useClients()
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [editing, setEditing] = useState(null) // null: cerrado, {}: nuevo, {id, ...}: existente
  const [confirming, setConfirming] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const save = async (data) => {
    if (editing.id) {
      await patch(editing.id, data)
    } else {
      const created = await add(data)
      setSelectedId(created.id)
    }
    setEditing(null)
  }

  const askDelete = (client) => {
    setDeleteError('')
    setConfirming(client)
  }

  const doDelete = async () => {
    setDeleting(true)
    setDeleteError('')
    try {
      await remove(confirming.id)
      setSelectedId(null)
      setConfirming(null)
    } catch {
      setDeleteError('No se pudo eliminar. Intentá de nuevo.')
    }
    setDeleting(false)
  }

  const q = norm(search.trim())
  const digits = search.replace(/\D/g, '')
  const base = clients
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

  // KPI: salen de los datos guardados en cada cliente (sin lecturas extra).
  const weekFrom = addDays(toDateStr(new Date()), -6)
  const seenWeek = clients.filter((c) => c.lastVisit && c.lastVisit >= weekFrom).length
  const withVisits = clients.filter((c) => c.visits > 0)
  const visitsSum = withVisits.reduce((sum, c) => sum + c.visits, 0)

  const dash = (value) => (loading ? '—' : value)

  const kpis = [
    { key: 'count', icon: 'users', value: dash(clients.length), label: 'Clientes registrados' },
    { key: 'week', icon: 'calendar', value: dash(seenWeek), label: 'Atendidos en la semana' },
    {
      key: 'avg',
      icon: 'star',
      value: dash(withVisits.length ? (visitsSum / withVisits.length).toFixed(1).replace('.', ',') : '—'),
      label: 'Visitas promedio',
    },

  ]

  return (
    <>
      <div className={styles.top}>
        <div className={styles.titleWrap}>
          <span className={styles.titleIcon}><Icon name="users" size={26} /></span>
          <div>
            <h1>Clientes</h1>
            <p className={styles.sub}>Gestioná la información de tus clientes</p>
          </div>
        </div>
        <Button primary onClick={() => setEditing({})}>
          <Icon name="plus" size={18} /> Nuevo cliente
        </Button>
      </div>

      <div className={styles.bar}>
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Buscar por nombre o teléfono..."
          label="Buscar cliente"
          width="320px"
          focusWidth="480px"
        />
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
                <span className={styles.name}>{c.name}</span>
                {c.phone && (
                  <span className={styles.phone}>
                    <Icon name="phone" size={14} /> {c.phone}
                  </span>
                )}
              </span>
              <Icon name="chevronRight" size={18} />
            </button>
          ))}
        </div>

        <div className={styles.detail}>
          {selected ? (
            <ClientDetail
              key={selected.id}
              client={selected}
              onEdit={() => setEditing(selected)}
              onDelete={() => askDelete(selected)}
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

      {confirming && (
        <Modal title="Eliminar cliente" onClose={() => setConfirming(null)}>
          <p className={styles.confirmText}>
            ¿Eliminar a <b>{confirming.name}</b>? Se borra su ficha. Los turnos y cobros ya registrados no se modifican.
            Esta acción no se puede deshacer.
          </p>
          {deleteError && <p className={styles.error}>{deleteError}</p>}
          <div className={styles.confirmActions}>
            <Button onClick={() => setConfirming(null)}>Cancelar</Button>
            <Button danger disabled={deleting} onClick={doDelete}>
              Eliminar
            </Button>
          </div>
        </Modal>
      )}
    </>
  )
}