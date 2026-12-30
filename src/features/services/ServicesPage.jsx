import { useEffect, useState } from 'react'
import { useBusiness } from '../../context/BusinessContext'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import SearchBox from '../../components/ui/SearchBox'
import ServiceDetail from './components/ServiceDetail'
import ServiceForm from './components/ServiceForm'
import OthersSection from '../products/components/OthersSection'
import { formatDuration, formatMoney } from '../../utils/format'
import { listServices, createService, updateService, deleteService } from './api'
import styles from './ServicesPage.module.css'

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function ServicesPage() {
  const { business, role } = useBusiness()
  const isOwner = role === 'owner'
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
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

  const save = async (data) => {
    if (editing.id) {
      await updateService(business.id, editing.id, data)
      setServices((ss) => ss.map((s) => (s.id === editing.id ? { ...s, ...data } : s)))
    } else {
      const ref = await createService(business.id, data)
      setServices((ss) => [...ss, { id: ref.id, ...data }])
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
  const sorted = [...services].sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const matches = (s) => norm(s.name).includes(q)
  const found = sorted.filter(matches).length

  const selected = services.find((s) => s.id === selectedId)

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

        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Buscar servicio..."
          label="Buscar servicio"
          count={q ? { found, total: sorted.length } : null}
        />
      </div>

      <div className={`${styles.layout} ${selected ? styles.hasSel : ''}`}>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2>Servicios</h2>
            {!loading && <span className={styles.badge}>{services.length}</span>}
          </div>

          {loading && <p className={styles.empty}>Cargando...</p>}

          {!loading && (
            <div className={styles.grid}>
              {sorted.map((s, i) => {
                const on = s.id === selectedId
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    style={{ '--i': Math.min(i, 8) }}
                    className={`${styles.card} ${on ? styles.sel : ''} ${q && !matches(s) ? styles.dim : ''}`}
                    onClick={() => setSelectedId(on ? null : s.id)}
                  >
                    <span className={styles.ico}>
                      <Icon name="scissors" size={22} />
                    </span>
                    <span className={styles.txt}>
                      <span className={styles.name}>{s.name}</span>
                      <span className={styles.meta}>
                        <b>{formatMoney(s.price)}</b>
                        {s.duration && (
                          <span className={styles.dur}>
                            <Icon name="clock" size={14} />
                            {formatDuration(s.duration)}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                )
              })}

              {isOwner && (
                <button
                  type="button"
                  className={styles.add}
                  style={{ '--i': Math.min(sorted.length, 8) }}
                  onClick={() => setEditing({})}
                >
                  <span className={styles.addIco}>
                    <Icon name="plus" size={20} />
                  </span>
                  Nuevo servicio
                </button>
              )}
            </div>
          )}

          {!loading && sorted.length === 0 && <p className={styles.hint}>Todavía no cargaste servicios.</p>}
        </section>

        <aside className={styles.side}>
          <div className={styles.detail}>
            {selected ? (
              <ServiceDetail
                service={selected}
                onEdit={isOwner ? () => setEditing(selected) : undefined}
                onDelete={() => {
                  setDeleteError('')
                  setConfirming(selected)
                }}
                onBack={() => setSelectedId(null)}
              />
            ) : (
              <div className={styles.placeholder}>
                <Icon name="scissors" size={28} />
                <p>Seleccioná un servicio para ver su ficha.</p>
              </div>
            )}
          </div>

          <OthersSection />
        </aside>
      </div>

      {editing && (
        <Modal title={editing.id ? 'Editar servicio' : 'Nuevo servicio'} onClose={() => setEditing(null)}>
          <ServiceForm service={editing} onSave={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {confirming && (
        <Modal title="Eliminar servicio" onClose={() => setConfirming(null)}>
          <p className={styles.confirmText}>
            ¿Eliminar <b>{confirming.name}</b>? Esta acción no se puede deshacer. Los turnos y movimientos ya
            registrados conservan su nombre y precio.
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