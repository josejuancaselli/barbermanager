import { useEffect, useState } from 'react'
import Button from '../../../components/ui/Button'
import Dropdown from '../../../components/ui/Dropdown'
import Icon from '../../../components/ui/Icon'
import { useBusiness } from '../../../context/BusinessContext'
import { formatDuration, formatMoney } from '../../../utils/format'
import { listServices } from '../../services/api'
import { checkOverlap, createAppointment } from '../api'
import { DAY_NAMES, dayIndex, isOpenOn } from '../../settings/api'
import { fmtTime, toDateStr } from '../time'
import DurationMenu from './DurationMenu'
import styles from './ExpressForm.module.css'

// Servicios visibles al inicio y cuántos se suman con cada clic en "Servicios"
const STEP = 2

// Hora actual redondeada al cuarto de hora más cercano
const nowSlot = () => {
    const n = new Date()
    return Math.round((n.getHours() * 60 + n.getMinutes()) / 15) * 15
}

// Turno al paso: hoy, a la hora actual redondeada. Sin cliente. No puede pisar otro turno del barbero
// (los cancelados y los ya completados no cuentan).
export default function ExpressForm({ hours, barbers, barberId, onSaved, onCancel }) {
    const { business } = useBusiness()
    const [services, setServices] = useState([])
    const [serviceId, setServiceId] = useState('')
    const [shown, setShown] = useState(STEP)
    const [price, setPrice] = useState('')
    const [duration, setDuration] = useState(30)
    const [barber, setBarber] = useState(() =>
        barbers.some((b) => b.id === barberId) ? barberId : (barbers[0]?.id ?? null)
    )
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        listServices(business.id).then((s) => {
            const list = s
            setServices(list)
            if (list[0]) {
                setServiceId(list[0].id)
                setPrice(String(list[0].price))
                if (list[0].duration) setDuration(list[0].duration)
            }
        })
    }, [business.id])

    const pickService = (s) => {
        setServiceId(s.id)
        setPrice(String(s.price))
        if (s.duration) setDuration(s.duration)
    }

    const visible = services.slice(0, shown)
    const hasMore = shown < services.length

    const submit = async (e) => {
        e.preventDefault()
        const value = Number(price)
        if (!value) return setError('Ingresá el monto a cobrar.')
        const today = toDateStr(new Date())
        if (hours && !isOpenOn(hours, today)) {
            return setError(`Hoy la barbería no atiende (${DAY_NAMES[dayIndex(today)]}). Cambialo en Configuración → Horario laboral.`)
        }
        setError('')
        setSaving(true)
        try {
            const start = Math.min(nowSlot(), 24 * 60 - duration)
            const s = services.find((x) => x.id === serviceId)
            const b = barbers.find((x) => x.id === barber)
            const date = toDateStr(new Date())
            await checkOverlap(business.id, date, start, start + duration, b?.id ?? null, undefined, true)
            await createAppointment(business.id, {
                date,
                startMin: start,
                endMin: start + duration,
                barberId: b?.id ?? null,
                barberName: b?.savedName ?? b?.name ?? '',
                clientId: null,
                clientName: '',
                clientPhone: '',
                serviceId: s?.id ?? null,
                serviceName: s?.name ?? '',
                price: value,
                notes: '',
                type: 'express',
                status: 'in_progress',
            })
            onSaved(date, b?.id ?? null)
        } catch (err) {
            setSaving(false)
            if (err.clash) {
                const c = err.clash
                const other = c.clientName || (c.type === 'express' ? 'otro turno express' : 'otro turno')
                setError(`Se superpone con ${other} (${fmtTime(c.startMin)}–${fmtTime(c.endMin)}).`)
            } else {
                setError('No se pudo guardar el turno. Probá de nuevo.')
            }
        }
    }

    return (
        <form className={styles.form} onSubmit={submit}>
            <section className={styles.sec}>
                <h3>
                    <Icon name="scissors" size={18} />
                    Servicio
                </h3>
                <div
                    className={`${styles.chips} ${hasMore ? styles.more : ''}`}
                    role="group"
                    aria-label="Servicio"
                >
                    {visible.map((s, i) => (
                        <button
                            type="button"
                            key={s.id}
                            className={`${i < STEP ? styles.top : ''} ${serviceId === s.id ? styles.on : ''}`}
                            aria-pressed={serviceId === s.id}
                            onClick={() => pickService(s)}
                        >
                            <Icon name="scissors" size={22} />
                            <b>{s.name}</b>
                            <small>{formatMoney(s.price)}</small>
                        </button>
                    ))}
                    {hasMore && (
                        <button type="button" className={styles.plus} onClick={() => setShown((n) => n + STEP)}>
                            <Icon name="plus" size={22} />
                            <b>Servicios</b>
                        </button>
                    )}
                </div>

                <div className={styles.row}>
                    <label className={styles.money}>
                        <span>$</span>
                        <input
                            value={price ? Number(price).toLocaleString('es-AR') : ''}
                            onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
                            inputMode="numeric"
                            placeholder="0"
                            aria-label="Monto a cobrar"
                        />
                        <Icon name="pencil" size={18} />
                    </label>

                    <Dropdown
                        align="right"
                        trigger={({ open, toggle }) => (
                            <button
                                type="button"
                                className={styles.dur}
                                aria-label="Duración"
                                aria-haspopup="listbox"
                                aria-expanded={open}
                                onClick={toggle}
                            >
                                <Icon name="clock" size={18} />
                                {formatDuration(duration)}
                            </button>
                        )}
                    >
                        {(close) => (
                            <DurationMenu
                                value={duration}
                                onPick={(d) => {
                                    setDuration(d)
                                    close()
                                }}
                            />
                        )}
                    </Dropdown>
                </div>
            </section>

            {barbers.length > 1 && (
                <section className={styles.sec}>
                    <h3>
                        <Icon name="user" size={18} />
                        Barbero
                    </h3>
                    <div className={styles.pick} role="group" aria-label="Barbero">
                        {barbers.map((b) => (
                            <button
                                type="button"
                                key={b.id}
                                style={{ '--bc': b.color }}
                                className={barber === b.id ? styles.on : ''}
                                aria-pressed={barber === b.id}
                                onClick={() => setBarber(b.id)}
                            >
                                <i />
                                {b.name}
                            </button>
                        ))}
                    </div>
                </section>
            )}

            <p className={styles.hint}>Se registra hoy a las {fmtTime(nowSlot() % (24 * 60))}.</p>

            {error && <p className={styles.error}>{error}</p>}

            <div className={styles.foot}>
                <button type="button" className={styles.cancel} onClick={onCancel}>
                    Cancelar
                </button>
                <Button primary type="submit" disabled={saving}>
                    {saving ? 'Guardando…' : 'Guardar corte al paso'}
                </Button>
            </div>
        </form>
    )
}