import { useEffect, useMemo, useState } from 'react'
import Button from '../../components/ui/Button'
import DateField from '../../components/ui/DateField'
import Icon from '../../components/ui/Icon'
import InfoTip from '../../components/ui/InfoTip'
import { useBusiness } from '../../context/BusinessContext'
import { formatMoney } from '../../utils/format'
import { addCovered, mergeById, missingParts } from '../../utils/ranges'
import { listByRange } from '../agenda/api'
import { addDays, toDateStr } from '../agenda/time'
import { listBarbers } from '../barbers/api'
import { METHOD_LABEL, listMovementsByRange } from '../cash/api'
import { useClients } from '../clients/ClientsContext'
import { DEFAULT_HOURS, getHours } from '../settings/api'
import { CrossRows, Donut, Heatmap, Radar, RankBars, TimeBars } from './StatsCharts'
import { computeExtra } from './extra'
import { CountBars, Facts, IncomeTypes, SplitBar } from './StatsExtra'
import extra from './StatsExtra.module.css'
import { computeStats, movementsCsv, peakText } from './stats'
import styles from './StatsPage.module.css'

const RANGES = [
  { value: '7', label: '7 días', days: 7 },
  { value: '30', label: '30 días', days: 30 },
  { value: '90', label: 'Trimestre', days: 90 },
  { value: '365', label: 'Año', days: 365 },
]

// Explicación breve de cada tarjeta (globo "?").
const INFO = {
  income: 'Suma de todos los ingresos del período: turnos cobrados y ventas de Otros.',
  net: 'Ingresos menos egresos del período.',
  ticket: 'Lo que se cobra en promedio por servicio. Solo turnos: no incluye las ventas de Otros.',
  completed: 'Turnos que quedaron completados (cobrados) en el período.',
  cancelRate: 'Turnos cancelados sobre cancelados más completados. No cuenta los que el sistema cancela solo por no cerrarse.',
  occupancy: 'Tiempo atendido sobre el horario laboral, en los días con turnos y promediado entre los barberos.',
  time: 'Compara lo que entró y lo que salió en cada día, semana o mes del período. Pasá el mouse por una barra para ver los montos.',
  methods: 'Qué parte de los ingresos se cobró en efectivo, transferencia y tarjeta.',
  radar:
    'Compara a los barberos en facturación, ticket, ocupación y cantidad de servicios. Cada eje se mide contra el mejor barbero. Solo cuenta cobros de turnos.',
  cross: 'Cuánto facturó cada barbero y en qué servicios. Los 5 servicios con más ingresos tienen color propio; el resto va en Otros.',
  heat: 'Cuántos turnos completados empezaron en cada día y hora. Cuanto más oscuro, más turnos. El recuadro marca la hora pico.',
  types:
    'Los ingresos del período separados en turnos cobrados y otros ingresos cargados a mano (productos y varios), con el detalle de cada concepto. Un corte cargado a mano en Caja cuenta como "otros".',
  ages: 'Edad de los clientes atendidos en el período, calculada a la fecha de fin del período. Solo cuenta clientes con fecha de nacimiento cargada.',
  clients:
    'Entre los clientes atendidos, cuántos se dieron de alta en este período (nuevos) y cuántos ya existían. "Volvieron" son los que tuvieron 2 o más turnos en el período.',
  cancels: 'Turnos cancelados a mano, por barbero y por día de la semana. No incluye los que el sistema cancela solo.',
  top: 'Los conceptos que más ingresos generaron, de mayor a menor, con la cantidad de ventas y lo que rinde cada una en promedio (ingresos divididos por veces vendido). Incluye artículos vendidos en Otros.',
  expenses: 'En qué conceptos se gastó más plata en el período y qué porcentaje del total de egresos es cada uno.',
}

const dmy = (s) => s.split('-').reverse().join('/')
const pad = (n) => String(n).padStart(2, '0')

// Tarjeta de un gráfico: título con su globo "?", estado de carga y mensaje de "sin datos".
function Panel({ title, sub, info, className = '', loading, empty, children }) {
  return (
    <section className={`${styles.panel} ${className}`}>
      <div className={styles.panelHead}>
        <div className={styles.titleLine}>
          <h2>{title}</h2>
          {info && <InfoTip label={title} text={info} />}
        </div>
        {sub && <p>{sub}</p>}
      </div>
      {loading ? (
        <p className={styles.empty}>Cargando…</p>
      ) : empty ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        children
      )}
    </section>
  )
}

// Sección de la pantalla: encabezado con ícono y grilla bento propia.
function Block({ icon, title, sub, children }) {
  return (
    <section className={styles.block}>
      <header className={styles.blockHead}>
        <span className={styles.blockIcon}>
          <Icon name={icon} size={20} />
        </span>
        <div>
          <h2>{title}</h2>
          <p>{sub}</p>
        </div>
      </header>
      <div className={styles.grid}>{children}</div>
    </section>
  )
}

export default function StatsPage() {
  const { business } = useBusiness()
  const { clients, loading: clientsLoading } = useClients()
  const today = toDateStr(new Date())

  const [rangeKey, setRangeKey] = useState('30')
  const [customFrom, setCustomFrom] = useState(() => addDays(toDateStr(new Date()), -29))
  const [customTo, setCustomTo] = useState(() => toDateStr(new Date()))
  // Todo lo descargado en esta visita (se reutiliza al cambiar de período) y qué fechas cubre.
  const [moves, setMoves] = useState([])
  const [apps, setApps] = useState([])
  const [covered, setCovered] = useState([])
  const [failedKey, setFailedKey] = useState(null)
  const [error, setError] = useState('')
  const [loadedAt, setLoadedAt] = useState(null)
  const [barbers, setBarbers] = useState([])
  const [hours, setHours] = useState(DEFAULT_HOURS)

  const preset = RANGES.find((r) => r.value === rangeKey)
  const from = preset ? addDays(today, -(preset.days - 1)) : customFrom
  const to = preset ? today : customTo
  const valid = from <= to

  // Barberos y horario laboral: una sola carga por visita.
  useEffect(() => {
    Promise.all([listBarbers(business.id), getHours(business.id)])
      .then(([list, businessHours]) => {
        setBarbers(list)
        setHours(businessHours)
      })
      .catch(() => { })
  }, [business.id])

  // Solo se descargan las fechas del período que todavía no se leyeron en esta visita
  // (movimientos y turnos). Cambiar entre períodos ya cubiertos no consume lecturas.
  const missing = useMemo(
    () => (valid ? missingParts(covered, from, to) : []),
    [valid, covered, from, to]
  )
  const missingKey = missing.map(([a, b]) => `${a}_${b}`).join('|')
  const loading = missing.length > 0 && failedKey !== missingKey

  useEffect(() => {
    if (!missing.length) return
    let off = false
    Promise.all(
      missing.map(([a, b]) =>
        Promise.all([listMovementsByRange(business.id, a, b), listByRange(business.id, a, b)])
      )
    )
      .then((results) => {
        if (off) return
        setMoves((prev) => mergeById(prev, results.flatMap((r) => r[0])))
        setApps((prev) => mergeById(prev, results.flatMap((r) => r[1])))
        setCovered((prev) => missing.reduce((acc, [a, b]) => addCovered(acc, a, b), prev))
        setLoadedAt(new Date())
        setError('')
      })
      .catch(() => {
        if (off) return
        setError('No se pudieron cargar los datos.')
        setFailedKey(missingKey)
      })
    return () => {
      off = true
    }
  }, [business.id, missing, missingKey])

  const refresh = () => {
    setMoves([])
    setApps([])
    setCovered([])
    setFailedKey(null)
    setError('')
  }

  const barberOf = (m) => m.barberName || barbers.find((b) => b.id === m.barberId)?.name || ''

  const periodMoves = useMemo(
    () => (valid && !loading ? moves.filter((m) => m.date >= from && m.date <= to) : []),
    [valid, loading, moves, from, to]
  )

  const data = useMemo(
    () =>
      valid && !loading
        ? computeStats({ movements: moves, appointments: apps, barbers, hours, from, to })
        : null,
    [valid, loading, moves, apps, barbers, hours, from, to]
  )

  const more = useMemo(
    () =>
      data ? computeExtra({ movements: moves, appointments: apps, clients, barbers, hours, from, to, base: data }) : null,
    [data, moves, apps, clients, barbers, hours, from, to]
  )

  const exportCsv = () => {
    const csv = movementsCsv(periodMoves, barberOf, METHOD_LABEL)
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `movimientos_${from}_${to}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const wait = loading || !data || !more
  const hasBarbers = data && data.barberRows.length >= 2

  const heatPanel = (
    <Panel
      title="Horario pico por día de la semana"
      info={INFO.heat}
      className={hasBarbers ? styles.s7 : styles.s12}
      sub={data?.heat.peak ? `Tu hora pico: ${peakText(data.heat.peak)}` : 'Turnos completados por hora de inicio'}
      loading={wait}
      empty={data && !data.heat.peak ? 'No hay turnos completados en este período.' : ''}
    >
      {data && <Heatmap heat={data.heat} />}
      {more && (more.quiet.day || more.quiet.hours.length > 0) && (
        <p className={extra.note}>
          Menos movimiento:{' '}
          {[more.quiet.day && `los ${more.quiet.day}`, more.quiet.hours.length > 0 && more.quiet.hours.join(', ')]
            .filter(Boolean)
            .join(' · ')}
          .
        </p>
      )}
    </Panel>
  )

  const kpis = more
    ? [
      {
        label: 'Facturación total',
        info: INFO.income,
        value: formatMoney(data.income),
        sub: `${data.serviceCount} ${data.serviceCount === 1 ? 'servicio cobrado' : 'servicios cobrados'}`,
      },
      {
        label: 'Saldo neto',
        info: INFO.net,
        value: `${more.net < 0 ? '−' : '+'}${formatMoney(Math.abs(more.net))}`,
        sub: `Egresos ${formatMoney(data.expense)}`,
        tone: more.net < 0 ? styles.neg : styles.pos,
      },
      { label: 'Ticket promedio', info: INFO.ticket, value: formatMoney(more.ticket), sub: 'Por servicio cobrado' },
      { label: 'Turnos completados', info: INFO.completed, value: String(more.completed), sub: 'En el período' },
      {
        label: 'Tasa de cancelación',
        info: INFO.cancelRate,
        value: more.cancelRate === null ? '—' : `${more.cancelRate}%`,
        sub: `${more.cancelled} ${more.cancelled === 1 ? 'turno cancelado' : 'turnos cancelados'}`,
      },
      { label: 'Ocupación', info: INFO.occupancy, value: `${Math.round(more.occupancy * 100)}%`, sub: 'Del horario laboral' },
    ]
    : []

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBox}>
          <span className={styles.titleIcon}>
            <Icon name="trendUp" size={26} />
          </span>
          <div>
            <div className={styles.titleRow}>
              <h1>Estadísticas</h1>
              {loadedAt && !loading && (
                <span className={styles.badge}>
                  <i /> Actualizado hoy {pad(loadedAt.getHours())}:{pad(loadedAt.getMinutes())}
                </span>
              )}
            </div>
            <p className={styles.sub}>Análisis de ingresos, barberos, servicios y horarios</p>
          </div>
        </div>
        <div className={styles.controls}>
          <div className={styles.chips} role="group" aria-label="Período">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                className={rangeKey === r.value ? styles.on : ''}
                aria-pressed={rangeKey === r.value}
                onClick={() => setRangeKey(r.value)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`${styles.rangeBtn} ${rangeKey === 'custom' ? styles.on : ''}`}
            aria-pressed={rangeKey === 'custom'}
            onClick={() => setRangeKey('custom')}
          >
            <Icon name="calendar" size={16} />
            {dmy(from)} – {dmy(to)}
          </button>
          <Button onClick={refresh} disabled={wait}>
            <Icon name="clock" size={16} /> Actualizar
          </Button>
          <Button onClick={exportCsv} disabled={wait || periodMoves.length === 0}>
            <Icon name="file" size={16} /> Exportar CSV
          </Button>
        </div>
      </header>

      {rangeKey === 'custom' && (
        <div className={styles.customRange}>
          <DateField label="Desde" value={customFrom} onChange={setCustomFrom} />
          <DateField label="Hasta" value={customTo} onChange={setCustomTo} />
        </div>
      )}

      {!valid && <div className={styles.error}>La fecha "Desde" es posterior a la fecha "Hasta".</div>}
      {error && (
        <div className={`${styles.error} ${styles.banner}`}>
          <span>{error}</span>
          <Button onClick={refresh} disabled={loading}>
            Reintentar
          </Button>
        </div>
      )}

      <section className={styles.kpis} aria-label="Indicadores del período">
        {(wait ? Array.from({ length: 6 }) : kpis).map((k, i) => (
          <div className={styles.kpi} key={k?.label ?? i}>
            <span className={styles.kpiLabel}>
              {k?.label ?? ' '}
              {k && <InfoTip label={k.label} text={k.info} />}
            </span>
            <strong className={k?.tone}>{k ? k.value : '—'}</strong>
            <small>{k?.sub ?? ' '}</small>
          </div>
        ))}
      </section>

      <Block icon="dollar" title="Caja" sub="Ingresos, egresos y medios de pago">
        <Panel
          title={`Ingresos vs egresos por ${data ? { day: 'día', week: 'semana', month: 'mes' }[data.unit] : 'día'}`}
          info={INFO.time}
          className={styles.s8}
          loading={wait}
          empty={data && data.income === 0 && data.expense === 0 ? 'No hay movimientos en este período.' : ''}
        >
          {data && <TimeBars buckets={data.buckets} />}
        </Panel>

        <Panel
          title="Distribución por medio de pago"
          sub="Solo ingresos"
          info={INFO.methods}
          className={`${styles.s4} ${styles.tint}`}
          loading={wait}
          empty={data && data.income === 0 ? 'No hay ingresos en este período.' : ''}
        >
          {data && <Donut items={data.methods} total={data.income} />}
        </Panel>

        <Panel
          title="Ingresos por tipo"
          sub="Cuánto entró por turnos y cuánto por otros, con su detalle"
          info={INFO.types}
          className={`${styles.s7} ${styles.tint}`}
          loading={wait}
          empty={data && data.income === 0 ? 'No hay ingresos en este período.' : ''}
        >
          {more && (
            <IncomeTypes
              parts={[
                { label: 'Turnos', color: '#257de0', ...more.incomeTypes.services },
                { label: 'Otros (productos y varios)', color: '#f47230', ...more.incomeTypes.other },
              ]}
            />
          )}
        </Panel>

        <Panel
          title="Egresos por concepto"
          sub="En qué se va la plata"
          info={INFO.expenses}
          className={styles.s5}
          loading={wait}
          empty={data && data.expenseRows.length === 0 ? 'No hay egresos en este período.' : ''}
        >
          {data && <RankBars rows={data.expenseRows} color="#c8323a" sub={(r) => `${r.pct}%`} />}
        </Panel>
      </Block>

      <Block icon="users" title="Clientes" sub="Quiénes vienen y cuántos vuelven">
        <Panel
          title="Clientes nuevos y existentes"
          sub="Clientes atendidos en el período"
          info={INFO.clients}
          className={styles.s7}
          loading={wait || clientsLoading}
          empty={more && more.clients.served === 0 && more.clients.registered === 0 ? 'No hay clientes en este período.' : ''}
        >
          {more && (
            <>
              <SplitBar
                parts={[
                  { label: 'Nuevos', value: more.clients.newServed, color: '#00b894' },
                  { label: 'Existentes', value: more.clients.existing, color: '#257de0' },
                ]}
              />
              <Facts
                rows={[
                  { label: 'Clientes dados de alta', value: more.clients.registered },
                  { label: 'Volvieron (2 o más visitas)', value: `${more.clients.returningPct}%` },
                  {
                    label: 'Visitas por cliente',
                    value: more.clients.perClient.toFixed(1).replace('.', ','),
                  },
                ]}
              />
              {more.clients.withoutClient > 0 && (
                <p className={extra.note}>
                  {more.clients.withoutClient}{' '}
                  {more.clients.withoutClient === 1 ? 'turno sin cliente asociado no se incluye' : 'turnos sin cliente asociado no se incluyen'}{' '}
                  (turnos express).
                </p>
              )}
            </>
          )}
        </Panel>

        <Panel
          title="Edades"
          sub="Clientes atendidos, por franja de edad"
          info={INFO.ages}
          className={`${styles.s5} ${styles.tint}`}
          loading={wait || clientsLoading}
          empty={more && more.clients.ages.length === 0 ? 'Ningún cliente atendido tiene fecha de nacimiento cargada.' : ''}
        >
          {more && (
            <>
              <CountBars rows={more.clients.ages} color="#00b894" />
              {more.clients.withoutBirth > 0 && (
                <p className={extra.note}>
                  {more.clients.withoutBirth}{' '}
                  {more.clients.withoutBirth === 1 ? 'cliente sin fecha de nacimiento no se incluye' : 'clientes sin fecha de nacimiento no se incluyen'}.
                </p>
              )}
            </>
          )}
        </Panel>

      </Block>



      <Block icon="scissors" title="Servicios" sub="Qué se vende más">
        <Panel
          title="Top servicios"
          sub="Por ingresos (incluye artículos de Otros)"
          info={INFO.top}
          className={styles.s12}
          loading={wait}
          empty={data && data.topServices.length === 0 ? 'No hay ingresos en este período.' : ''}
        >
          {data && (
            <RankBars
              rows={data.topServices}
              color="#5b4bdb"
              ranked
              sub={(r) =>
                `${r.count} ${r.count === 1 ? 'venta' : 'ventas'} · ${formatMoney(Math.round(r.amount / r.count))} c/u`
              }
            />
          )}
        </Panel>
      </Block>

      <Block icon="list" title="Miscelánea" sub="Datos cruzados: barberos, servicios, días y horarios">
        {hasBarbers && (
          <>
            <Panel title="Rendimiento por barbero" sub="Cobros de turnos" info={INFO.radar} className={`${styles.s5} ${styles.tall}`}>
              <Radar rows={data.barberRows} />
            </Panel>
            <Panel
              title="Cruce servicio × barbero"
              sub="Ingresos por servicio de cada barbero"
              info={INFO.cross}
              className={styles.s7}
            >
              <CrossRows rows={data.crossRows} legend={data.svcLegend} />
            </Panel>
          </>
        )}
        {heatPanel}

        <Panel
          title="Cancelaciones"
          sub="Cancelaciones manuales de turnos"
          info={INFO.cancels}
          className={styles.s12}
          loading={wait}
          empty={more && more.cancelled === 0 ? 'No hubo cancelaciones en este período.' : ''}
        >
          {more && (
            <div className={styles.twoCols}>
              <div>
                <p className={extra.sectionLabel}>Por barbero</p>
                <CountBars rows={more.cancelBarbers} color="#f2a600" />
              </div>
              <div>
                <p className={extra.sectionLabel}>Por día de la semana</p>
                <CountBars rows={more.cancelDays} color="#f2a600" />
              </div>
            </div>
          )}
        </Panel>
      </Block>
    </div>
  )
}