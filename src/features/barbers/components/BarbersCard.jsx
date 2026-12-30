import { useEffect, useState } from 'react'
import Button from '../../../components/ui/Button'
import CardHead from '../../../components/ui/CardHead'
import Dropdown from '../../../components/ui/Dropdown'
import Icon from '../../../components/ui/Icon'
import Modal from '../../../components/ui/Modal'
import { useAuth } from '../../../context/AuthContext'
import { useBusiness } from '../../../context/BusinessContext'
import { createBarber, listBarbers, updateBarber } from '../api'
import { MAX_ACCESS, deleteBarber, grantAccess, restoreAccess, revokeAccess } from '../access'
import AccessForm from './AccessForm'
import BarberForm from './BarberForm'
import styles from './BarbersCard.module.css'

const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

export default function BarbersCard() {
  const { user } = useAuth()
  const { business } = useBusiness()
  const [barbers, setBarbers] = useState([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(null)
  const [tick, setTick] = useState(0)
  const [granting, setGranting] = useState(null)
  const [revoking, setRevoking] = useState(null)
  const [revokeError, setRevokeError] = useState('')
  const [removing, setRemoving] = useState(null)
  const [removeError, setRemoveError] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let off = false
    listBarbers(business.id).then((b) => {
      if (!off) {
        setBarbers(b.filter((x) => !x.deleted && !x.owner))
        setLoading(false)
      }
    })
    return () => {
      off = true
    }
  }, [business.id, tick])

  const hasAccess = (b) => Boolean(b.uid) && !b.accessOff

  const save = async (data) => {
    // Desactivar también quita el acceso
    if (editing.id && !data.active && hasAccess(editing)) await revokeAccess(business.id, editing)
    if (editing.id) await updateBarber(business.id, editing.id, data)
    else await createBarber(business.id, data)
    setEditing(null)
    setTick((t) => t + 1)
  }

  // Ejecuta un cambio desde el menú, muestra el error si falla y recarga la lista
  const run = async (fn) => {
    setError('')
    try {
      await fn()
    } catch {
      setError('No se pudo guardar el cambio. Probá de nuevo.')
    }
    setTick((t) => t + 1)
  }

  const toggleActive = (b) =>
    run(async () => {
      if (b.active && hasAccess(b)) await revokeAccess(business.id, b)
      await updateBarber(business.id, b.id, { active: !b.active })
    })

  const remove = async () => {
    try {
      await deleteBarber(business.id, removing)
      setRemoving(null)
      setTick((t) => t + 1)
    } catch (e) {
      setRemoveError(
        e.code === 'has-pending'
          ? 'Tiene turnos pendientes. Reasignalos o cancelalos antes de eliminarlo.'
          : 'No se pudo eliminar. Probá de nuevo.'
      )
    }
  }

  const grant = async (email, password) => {
    await grantAccess(business.id, granting, email, password)
    setGranting(null)
    setTick((t) => t + 1)
  }

  const revoke = async () => {
    try {
      await revokeAccess(business.id, revoking)
      setRevoking(null)
      setTick((t) => t + 1)
    } catch {
      setRevokeError('No se pudo quitar el acceso. Probá de nuevo.')
    }
  }

  const activeCount = barbers.filter((b) => b.active).length
  const maxAccess = business.barberLogins ?? MAX_ACCESS
  const used = barbers.filter(hasAccess).length
  const full = used >= maxAccess

  return (
    <section className={styles.card}>
      <CardHead
        icon="users"
        title="Barberos"
        sub={loading ? ' ' : `${activeCount} ${activeCount === 1 ? 'barbero activo' : 'barberos activos'}`}
      >
        <Button primary className={styles.addTop} onClick={() => setEditing({})}>
          <Icon name="plus" size={18} /> Agregar barbero
        </Button>
      </CardHead>

      {!loading && barbers.length === 0 && (
        <p className={styles.empty}>Todavía no cargaste barberos.</p>
      )}

      <ul className={styles.list}>
        {barbers.map((b) => (
          <li key={b.id} className={styles.row}>
            <span className={styles.dot} style={{ background: b.color }}>
              {initials(b.name)}
            </span>
            <span className={styles.name}>
              {b.name}
              {b.email && (
                <small className={styles.email}>
                  {b.email}
                  {b.accessOff && ' · sin acceso'}
                </small>
              )}
            </span>
            <span className={b.active ? styles.on : styles.off}>
              {b.active ? 'Activo' : 'Inactivo'}
            </span>
            <button className={styles.iconBtn} onClick={() => setEditing(b)} aria-label={`Editar ${b.name}`}>
              <Icon name="pencil" size={18} />
            </button>
            <Dropdown
              align="right"
              trigger={({ open, toggle }) => (
                <button
                  className={styles.iconBtn}
                  onClick={toggle}
                  aria-label={`Más acciones de ${b.name}`}
                  aria-expanded={open}
                >
                  <Icon name="dots" size={18} />
                </button>
              )}
            >
              {(close) => {
                const item = (label, onClick, disabled) => (
                  <button
                    type="button"
                    className={styles.menuItem}
                    disabled={disabled}
                    onClick={() => {
                      close()
                      onClick()
                    }}
                  >
                    {label}
                  </button>
                )
                const limitText = `Límite de ${maxAccess} accesos`
                return (
                  <>
                    {hasAccess(b) &&
                      item('Quitar acceso', () => {
                        setRevokeError('')
                        setRevoking(b)
                      })}
                    {b.active && b.accessOff && (
                      <>
                        {item(full ? limitText : 'Devolver acceso', () => run(() => restoreAccess(business.id, b)), full)}
                        {!full && item('Usar otro correo', () => setGranting(b))}
                      </>
                    )}
                    {b.active && !b.uid && item(full ? limitText : 'Crear acceso', () => setGranting(b), full)}
                    {item(b.active ? 'Desactivar' : 'Activar', () => toggleActive(b))}
                    {item('Eliminar', () => {
                      setRemoveError('')
                      setRemoving(b)
                    })}
                  </>
                )
              }}
            </Dropdown>
          </li>
        ))}
      </ul>

      <Button primary className={styles.addBottom} onClick={() => setEditing({})}>
        <Icon name="plus" size={18} /> Agregar barbero
      </Button>

      {error && <p className={styles.empty}>{error}</p>}

      <p className={styles.hint}>
        Accesos de barbero: {used} de {maxAccess}. Con un solo barbero, la agenda no muestra selector. Los barberos inactivos conservan turnos pasados.
      </p>

      {editing && (
        <Modal title={editing.id ? 'Editar barbero' : 'Nuevo barbero'} onClose={() => setEditing(null)}>
          <BarberForm barber={editing.id ? editing : null} onSave={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {granting && (
        <Modal title="Crear acceso" onClose={() => setGranting(null)}>
          <AccessForm barber={granting} ownEmail={user.email} onSave={grant} onCancel={() => setGranting(null)} />
        </Modal>
      )}

      {removing && (
        <Modal title="Eliminar barbero" onClose={() => setRemoving(null)}>
          <p>
            ¿Eliminar a {removing.name}? No se puede deshacer. Sus turnos y cobros pasados conservan el nombre.
          </p>
          {removeError && <p className={styles.empty}>{removeError}</p>}
          <div className={styles.actions}>
            <Button onClick={() => setRemoving(null)}>Cancelar</Button>
            <Button danger onClick={remove}>
              Eliminar
            </Button>
          </div>
        </Modal>
      )}

      {revoking && (
        <Modal title="Quitar acceso" onClose={() => setRevoking(null)}>
          <p>
            {revoking.name} ({revoking.email}) no va a poder entrar más a la barbería. Sus turnos y cobros se conservan.
          </p>
          {revokeError && <p className={styles.empty}>{revokeError}</p>}
          <div className={styles.actions}>
            <Button onClick={() => setRevoking(null)}>Cancelar</Button>
            <Button danger onClick={revoke}>
              Quitar acceso
            </Button>
          </div>
        </Modal>
      )}
    </section>
  )
}