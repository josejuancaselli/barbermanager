import { useEffect, useState } from 'react'
import Button from '../../../components/ui/Button'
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

  return (
    <section className={styles.card}>
      <header className={styles.head}>
        <h2>
          <Icon name="users" /> Barberos
        </h2>
        <Button primary className={styles.addTop} onClick={() => setEditing({})}>
          <Icon name="plus" size={18} /> Agregar barbero
        </Button>
      </header>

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
            <button className={styles.edit} onClick={() => setEditing(b)} aria-label={`Editar ${b.name}`}>
              <Icon name="pencil" size={18} />
            </button>
          </li>
        ))}
      </ul>

      <Button primary className={styles.addBottom} onClick={() => setEditing({})}>
        <Icon name="plus" size={18} /> Agregar barbero
      </Button>

      <p className={styles.hint}>
        Con un solo barbero, la agenda no muestra selector. Un barbero inactivo conserva sus turnos
        pasados pero no aparece al crear turnos nuevos.
      </p>

      {editing && (
        <Modal title={editing.id ? 'Editar barbero' : 'Nuevo barbero'} onClose={() => setEditing(null)}>
          <BarberForm barber={editing.id ? editing : null} onSave={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </section>
  )
}