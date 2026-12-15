import Avatar from '../../../components/ui/Avatar'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import styles from './ClientDetail.module.css'

const formatDate = (d) => d.split('-').reverse().join('/')

const STATS = [
    { icon: 'calendar', label: 'Última visita' },
    { icon: 'star', label: 'Visitas' },
    { icon: 'dollar', label: 'Total gastado' },
    { icon: 'trophy', label: 'Servicio más frecuente' },
]

export default function ClientDetail({ client, onEdit, onArchive, onBack }) {
    const archiveLabel = client.active ? 'Archivar' : 'Restaurar'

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
                            <span className={`${styles.tag} ${client.active ? '' : styles.off}`}>
                                {client.active ? 'Activo' : 'Archivado'}
                            </span>
                        </div>
                        <div className={styles.meta}>
                            {client.phone && (
                                <span>
                                    <Icon name="phone" size={16} /> {client.phone}
                                </span>
                            )}
                            {client.birthDate && (
                                <span className={styles.birth}>
                                    <Icon name="calendar" size={16} /> Nac. {formatDate(client.birthDate)}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className={styles.actions}>
                        <Button onClick={onEdit}>
                            <Icon name="pencil" size={16} /> Editar
                        </Button>
                        <Button onClick={onArchive}>{archiveLabel}</Button>
                    </div>
                </div>

                <div className={styles.stats}>
                    {STATS.map((s) => (
                        <div key={s.label} className={styles.stat}>
                            <span className={styles.statIcon}>
                                <Icon name={s.icon} size={18} />
                            </span>
                            <span className={styles.statLabel}>{s.label}</span>
                            <strong className={styles.statValue}>—</strong>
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
                    <Button onClick={onArchive}>{archiveLabel}</Button>
                </section>

                <section className={styles.history}>
                    <h3 className={styles.title}>
                        <Icon name="clock" /> Historial de atenciones
                    </h3>
                    <p className={styles.empty}>Todavía no hay atenciones registradas.</p>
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