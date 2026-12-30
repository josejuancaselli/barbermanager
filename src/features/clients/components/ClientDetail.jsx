import { useEffect, useState } from 'react'
import Avatar from '../../../components/ui/Avatar'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { useBusiness } from '../../../context/BusinessContext'
import { fmtTime } from '../../agenda/time'
import { formatMoney } from '../../../utils/format'
import { readHistoryYear } from '../stats'
import styles from './ClientDetail.module.css'

const formatDate = (d) => d.split('-').reverse().join('/')
const yearOf = (d) => Number(d.slice(0, 4))

const FIRST = 3 // atenciones visibles al abrir la ficha
const STEP = 5 // atenciones que suma cada "Ver más"

// Servicio más comprado según los contadores del cliente (en empate gana el primero guardado).
function topService(counts = {}) {
    let top = null
    Object.entries(counts).forEach(([name, n]) => {
        if (!top || n > top.n) top = { name, n }
    })
    return top?.name ?? null
}

export default function ClientDetail({ client, onEdit, onDelete, onBack }) {
    const { business, role } = useBusiness()
    const canDelete = role === 'owner'
    const [data, setData] = useState({ key: null, items: [], next: null, failed: false })
    const [count, setCount] = useState(FIRST)
    const [busy, setBusy] = useState(false)

    // Historial: un documento por año (1 lectura), empezando por el año de la última visita. "Ver más"
    // trae años anteriores solo cuando hace falta. Los totales salen del cliente (0 lecturas).
    const hasVisits = client.visits > 0 && !!client.lastVisit
    const key = `${client.id}|${client.updatedAt}`
    const firstYear = client.firstVisit ? yearOf(client.firstVisit) : null

    useEffect(() => {
        if (!client.visits || !client.lastVisit) return
        let off = false
        const start = yearOf(client.lastVisit)
        const stop = client.firstVisit ? yearOf(client.firstVisit) : start
        readHistoryYear(business.id, client.id, start)
            .then(
                (items) =>
                    !off && setData({ key, items, next: start - 1 >= stop ? start - 1 : null, failed: false })
            )
            .catch(() => !off && setData({ key, items: [], next: null, failed: true }))
        return () => {
            off = true
        }
    }, [business.id, client.id, client.lastVisit, client.visits, client.firstVisit, key])

    const loading = hasVisits && data.key !== key
    const items = loading || !hasVisits ? [] : data.items
    const shown = items.slice(0, count)
    const canMore = items.length > count || data.next !== null

    const more = async () => {
        const target = count + STEP
        setCount(target)
        if (items.length >= target || data.next === null) return
        setBusy(true)
        try {
            let list = items
            let y = data.next
            while (list.length < target && y >= firstYear) {
                list = [...list, ...(await readHistoryYear(business.id, client.id, y))]
                y -= 1
            }
            setData((d) => (d.key === key ? { ...d, items: list, next: y >= firstYear ? y : null } : d))
        } catch {
            setData((d) => ({ ...d, moreFailed: true }))
        } finally {
            setBusy(false)
        }
    }

    const STATS = [
        { icon: 'calendar', label: 'Última visita', value: client.lastVisit ? formatDate(client.lastVisit) : '—' },
        { icon: 'star', label: 'Visitas', value: client.visits || 0 },
        { icon: 'dollar', label: 'Total gastado', value: formatMoney(client.spent || 0) },
        { icon: 'trophy', label: 'Servicio más frecuente', value: topService(client.serviceCounts) ?? '—' },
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
                        {canDelete && (
                            <Button danger onClick={onDelete}>
                                <Icon name="trash" size={16} /> Eliminar
                            </Button>
                        )}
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
                    {canDelete && (
                        <Button danger onClick={onDelete}>
                            <Icon name="trash" size={16} /> Eliminar
                        </Button>
                    )}
                </section>

                <section className={styles.history}>
                    <h3 className={styles.title}>
                        <Icon name="clock" /> Historial de atenciones
                    </h3>
                    {client.firstVisit && (
                        <p className={styles.since}>Primera visita: {formatDate(client.firstVisit)}</p>
                    )}
                    {loading ? (
                        <p className={styles.empty}>Cargando…</p>
                    ) : data.failed ? (
                        <p className={styles.empty}>No se pudo cargar el historial.</p>
                    ) : items.length === 0 ? (
                        <p className={styles.empty}>Todavía no hay atenciones registradas.</p>
                    ) : (
                        <>
                            <ul className={styles.list}>
                                {shown.map((a) => (
                                    <li key={a.id} className={styles.item}>
                                        <div className={styles.when}>
                                            {formatDate(a.d)}
                                            <span>{fmtTime(a.t)}</span>
                                        </div>
                                        <div className={styles.what}>
                                            <strong>{a.s || 'Servicio sin especificar'}</strong>
                                            <span>{a.b || 'Sin barbero'}</span>
                                        </div>
                                        <div className={styles.how}>
                                            <strong>{formatMoney(a.a || 0)}</strong>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                            {data.moreFailed && (
                                <p className={styles.empty}>No se pudieron cargar más atenciones.</p>
                            )}
                            {canMore && (
                                <Button onClick={more} disabled={busy}>
                                    {busy ? 'Cargando…' : 'Ver más'}
                                </Button>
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