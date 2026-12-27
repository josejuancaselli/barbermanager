import { useEffect, useState } from 'react'
import Button from '../../../components/ui/Button'
import CardHead from '../../../components/ui/CardHead'
import Dropdown from '../../../components/ui/Dropdown'
import Icon from '../../../components/ui/Icon'
import Modal from '../../../components/ui/Modal'
import { useBusiness } from '../../../context/BusinessContext'
import { createBarber, listBarbers, updateBarber } from '../api'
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
  const { business } = useBusiness()
  const [barbers, setBarbers] = useState([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let off = false
    listBarbers(business.id).then((b) => {
      if (!off) {
        setBarbers(b)
        setLoading(false)
      }
    })
    return () => {
      off = true
    }
  }, [business.id, tick])

  const save = async (data) => {
    if (editing.id) await updateBarber(business.id, editing.id, data)
    else await createBarber(business.id, data)
    setEditing(null)
    setTick((t) => t + 1)
  }

  const toggleActive = async (b) => {
    await updateBarber(business.id, b.id, { active: !b.active })
    setTick((t) => t + 1)
  }

  const activeCount = barbers.filter((b) => b.active).length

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
            <span className={styles.name}>{b.name}</span>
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
              {(close) => (
                <button
                  type="button"
                  className={styles.menuItem}
                  onClick={() => {
                    close()
                    toggleActive(b)
                  }}
                >
                  {b.active ? 'Desactivar' : 'Activar'}
                </button>
              )}
            </Dropdown>
          </li>
        ))}
      </ul>

      <Button primary className={styles.addBottom} onClick={() => setEditing({})}>
        <Icon name="plus" size={18} /> Agregar barbero
      </Button>

      <p className={styles.hint}>
        Con un solo barbero, la agenda no muestra selector. Los barberos inactivos conservan turnos pasados.
      </p>

      {editing && (
        <Modal title={editing.id ? 'Editar barbero' : 'Nuevo barbero'} onClose={() => setEditing(null)}>
          <BarberForm barber={editing.id ? editing : null} onSave={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </section>
  )
}