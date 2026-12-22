import { useEffect, useMemo, useState } from 'react'
import Avatar from '../../../components/ui/Avatar'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { useBusiness } from '../../../context/BusinessContext'
import { listByClient } from '../../agenda/api'
import { STATUS_LABEL, normalizeStatus } from '../../agenda/status'
import { fmtTime } from '../../agenda/time'
import { formatMoney } from '../../../utils/format'
import styles from './ClientDetail.module.css'

const formatDate = (d) => d.split('-').reverse().join('/')

const FIRST = 3 // atenciones visibles al abrir la ficha
const STEP = 5 // atenciones que suma cada "Ver más"

// Estadísticas de la ficha: solo cuentan los turnos completados (cobrados).
// `items` viene ordenado del más reciente al más antiguo.
function summarize(items) {
    const done = items.filter((a) => normalizeStatus(a.status) === 'completed')
    const counts = new Map()
    done.forEach((a) => {
        if (a.serviceName) counts.set(a.serviceName, (counts.get(a.serviceName) ?? 0) + 1)
    })
    // En empate gana el servicio más reciente (el Map conserva el orden de inserción)
    let top = null
    counts.forEach((n, name) => {
        if (!top || n > top.n) top = { name, n }
    })
    return {
        last: done[0]?.date ?? null,
        visits: done.length,
        total: done.reduce((sum, a) => sum + (a.paidAmount || 0), 0),
        service: top?.name ?? null,
    }
}

export default function ClientDetail({ client, onEdit, onDelete, onBack }) {
    const { business } = useBusiness()
    const [data, setData] = useState({ id: null, items: [], failed: false })
    const [count, setCount] = useState(FIRST)

    // Una lectura por ficha abierta (al cambiar de cliente). Editar el cliente no vuelve a leer.
    useEffect(() => {
        let off = false
        listByClient(business.id, client.id)
            .then((items) => !off && setData({ id: client.id, items, failed: false }))
            .catch(() => !off && setData({ id: client.id, items: [], failed: true }))
        return () => {
            off = true
        }
    }, [business.id, client.id])

    const loading = data.id !== client.id
    const items = useMemo(() => (loading ? [] : data.items), [loading, data.items])
    const sum = useMemo(() => summarize(items), [items])
    const shown = items.slice(0, count)

    const dash = (value) => (loading || data.failed ? '—' : value)
    const STATS = [
        { icon: 'calendar', label: 'Última visita', value: dash(sum.last ? formatDate(sum.last) : '—') },
        { icon: 'star', label: 'Visitas', value: dash(sum.visits) },
        { icon: 'dollar', label: 'Total gastado', value: dash(formatMoney(sum.total)) },
        { icon: 'trophy', label: 'Servicio más frecuente', value: dash(sum.service ?? '—') },
    ]

    return (
        <div>
            <header className={styles.bar}>
                <button className={styles.backBtn} onClick={onBack} aria-label="Volver">
                    <Icon name="chevronLeft" size={24} />
                </button>
                <span>Cliente</span>
            </header>

            <div className={styles.card}>
                <div className={styles.head}>
                    <Avatar name={client.name} size={72} />
                    <div className={styles.info}>
                        <div className={styles.nameRow}>
                            <h2 className={styles.name}>{client.name}</h2>
                        </div>
                        <div className={styles.meta}>
                            {client.phone && (
                                <span>
                                    <Icon name="phone" size={16} /> {client.phone}
                                </span>
                            )}
                            {client.birthDate && (
                                <span className={styles.birth}>
                                    <Icon name="calendar" size={16} /> {formatDate(client.birthDate)}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className={styles.actions}>
                        <Button onClick={onEdit}>
                            <Icon name="pencil" size={16} /> Editar
                        </Button>
                        <Button danger onClick={onDelete}>
                            <Icon name="trash" size={16} /> Eliminar
                        </Button>
                    </div>
                </div>

                <div className={styles.stats}>
                    {STATS.map((s) => (
                        <div key={s.label} className={styles.stat}>
                            <span className={styles.statIcon}>
                                <Icon name={s.icon} size={18} />
                            </span>
                            <span className={styles.statLabel}>{s.label}</span>
                            <strong className={styles.statValue}>{s.value}</strong>
                        </div>
                    ))}
                </div>

                <section className={styles.extra}>
                    <h3 className={styles.title}>
                        <Icon name="file" /> Datos adicionales
                    </h3>
                    <dl className={styles.dl}>
                        <dt>Fecha de nacimiento</dt>
                        <dd>{client.birthDate ? formatDate(client.birthDate) : '—'}</dd>
                        <dt>Observaciones</dt>
                        <dd>{client.notes || '—'}</dd>
                    </dl>
                    <Button onClick={onEdit}>
                        <Icon name="pencil" size={16} /> Editar datos
                    </Button>
                    <Button danger onClick={onDelete}>
                        <Icon name="trash" size={16} /> Eliminar
                    </Button>
                </section>

                <section className={styles.history}>
                    <h3 className={styles.title}>
                        <Icon name="clock" /> Historial de atenciones
                    </h3>
                    {loading ? (
                        <p className={styles.empty}>Cargando…</p>
                    ) : data.failed ? (
                        <p className={styles.empty}>No se pudo cargar el historial.</p>
                    ) : items.length === 0 ? (
                        <p className={styles.empty}>Todavía no hay atenciones registradas.</p>
                    ) : (
                        <>
                            <ul className={styles.list}>
                                {shown.map((a) => {
                                    const status = normalizeStatus(a.status)
                                    return (
                                        <li
                                            key={a.id}
                                            className={`${styles.item} ${status === 'cancelled' ? styles.cancelled : ''}`}
                                        >
                                            <div className={styles.when}>
                                                {formatDate(a.date)}
                                                <span>{fmtTime(a.startMin)}</span>
                                            </div>
                                            <div className={styles.what}>
                                                <strong>{a.serviceName || 'Servicio sin especificar'}</strong>
                                                <span>{a.barberName || 'Sin barbero'}</span>
                                            </div>
                                            <div className={styles.how}>
                                                <strong>
                                                    {formatMoney(status === 'completed' ? a.paidAmount || 0 : a.price || 0)}
                                                </strong>
                                                <span className={`${styles.badge} ${styles[status]}`}>
                                                    {STATUS_LABEL[status]}
                                                </span>
                                            </div>
                                        </li>
                                    )
                                })}
                            </ul>
                            {items.length > count && (
                                <Button onClick={() => setCount((n) => n + STEP)}>Ver más</Button>
                            )}
                        </>
                    )}
                </section>

                <div className={styles.note}>
                    <Icon name="info" />
                    <span>{client.notes || 'Podés agregar notas sobre este cliente'}</span>
                    <Button onClick={onEdit}>{client.notes ? 'Editar nota' : 'Agregar nota'}</Button>
                </div>
            </div>
        </div>
    )
}