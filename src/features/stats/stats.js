import { addDays, weekStart } from '../agenda/time'
import { normalizeStatus } from '../agenda/status'
import { METHODS } from '../cash/api'

// Colores de series (identidad): paleta categórica validada, en orden fijo.
export const SERVICE_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac']
export const OTHER_COLOR = '#8a89a0'
export const METHOD_COLORS = { cash: '#257de0', transfer: '#f47230', card: '#00b894' }
const NO_COLOR = '#5e5c78'

const SHORT_DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
export const LONG_DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const MONTH = new Intl.DateTimeFormat('es-AR', { month: 'short' })

const sum = (list) => list.reduce((total, m) => total + (m.amount || 0), 0)
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const dayDiff = (a, b) => Math.round((parse(b) - parse(a)) / 86400000)
const dow = (s) => (parse(s).getDay() + 6) % 7 // lunes = 0
const hourRange = (h) => `${h}–${h + 1} hs`

// Agrupa el período en barras: por día (hasta 35 días), por semana (hasta 120) o por mes.
function buildBuckets(from, to) {
  const total = dayDiff(from, to) + 1
  const unit = total <= 35 ? 'day' : total <= 120 ? 'week' : 'month'
  const list = []
  const index = {}
  const push = (key, label, title) => {
    index[key] = list.length
    list.push({ key, label, title, income: 0, expense: 0 })
  }
  if (unit === 'day') {
    for (let i = 0; i < total; i++) {
      const d = addDays(from, i)
      const [, m, dd] = d.split('-')
      const label = total <= 10 ? `${SHORT_DAYS[dow(d)]} ${Number(dd)}` : String(Number(dd))
      push(d, label, `${SHORT_DAYS[dow(d)]} ${dd}/${m}`)
    }
  } else if (unit === 'week') {
    let w = weekStart(from)
    while (w <= to) {
      const [, m, dd] = w.split('-')
      push(w, `${dd}/${m}`, `Semana del ${dd}/${m}`)
      w = addDays(w, 7)
    }
  } else {
    let [y, m] = from.split('-').map(Number)
    const [ty, tm] = to.split('-').map(Number)
    while (y < ty || (y === ty && m <= tm)) {
      const name = cap(MONTH.format(new Date(y, m - 1, 1)).replace('.', ''))
      push(`${y}-${String(m).padStart(2, '0')}`, `${name} ${String(y).slice(2)}`, `${name} ${y}`)
      m += 1
      if (m > 12) {
        m = 1
        y += 1
      }
    }
  }
  const keyOf = unit === 'day' ? (d) => d : unit === 'week' ? weekStart : (d) => d.slice(0, 7)
  return { unit, list, index, keyOf }
}

// Agrupa por nombre sumando monto y cantidad; devuelve lista ordenada de mayor a menor.
function groupBy(list, nameOf) {
  const map = new Map()
  list.forEach((m) => {
    const name = nameOf(m)
    const row = map.get(name) ?? { name, amount: 0, count: 0 }
    row.amount += m.amount || 0
    row.count += 1
    map.set(name, row)
  })
  return [...map.values()].sort((a, b) => b.amount - a.amount)
}

// Calcula todo lo que muestra Estadísticas a partir de los movimientos y turnos del período.
export function computeStats({ movements, appointments, barbers, hours, from, to }) {
  const moves = movements.filter((m) => m.date >= from && m.date <= to)
  const apps = appointments.filter((a) => a.date >= from && a.date <= to)
  const incomes = moves.filter((m) => m.type === 'income')
  const expenses = moves.filter((m) => m.type === 'expense')
  const services = incomes.filter((m) => m.source === 'appointment')
  const done = apps.filter((a) => normalizeStatus(a.status) === 'completed')
  const income = sum(incomes)
  const expense = sum(expenses)

  // Ingresos y egresos en el tiempo
  const { unit, list: buckets, index, keyOf } = buildBuckets(from, to)
  moves.forEach((m) => {
    const i = index[keyOf(m.date)]
    if (i === undefined) return
    if (m.type === 'income') buckets[i].income += m.amount || 0
    else buckets[i].expense += m.amount || 0
  })

  // Medios de pago (solo ingresos)
  const methods = METHODS.map((m) => {
    const amount = sum(incomes.filter((i) => i.method === m.value))
    return {
      value: m.value,
      label: m.label,
      color: METHOD_COLORS[m.value],
      amount,
      pct: income ? Math.round((amount / income) * 100) : 0,
    }
  })

  // Top servicios (servicios y artículos de Otros)
  const topServices = groupBy(incomes, (m) => m.category || 'Sin concepto')
  const topMax = topServices[0]?.amount || 0

  // Egresos por concepto
  const expenseBy = groupBy(expenses, (m) => m.category || 'Sin concepto')
  const expenseRows =
    expenseBy.length > 8
      ? [
          ...expenseBy.slice(0, 7),
          {
            name: 'Otros',
            amount: expenseBy.slice(7).reduce((t, r) => t + r.amount, 0),
            count: expenseBy.slice(7).reduce((t, r) => t + r.count, 0),
          },
        ]
      : expenseBy
  const expenseRowsPct = expenseRows.map((r) => ({
    ...r,
    pct: expense ? Math.round((r.amount / expense) * 100) : 0,
  }))

  // Barberos: facturación (cobros de turnos), servicios, ticket y ocupación
  const rowsByKey = new Map()
  const ensure = (id, fallbackName) => {
    const key = id || fallbackName
    if (!key) return null
    if (!rowsByKey.has(key)) {
      const barber = barbers.find((b) => b.id === id)
      rowsByKey.set(key, {
        key,
        name: barber?.name || fallbackName || 'Sin nombre',
        color: barber?.color || NO_COLOR,
        income: 0,
        count: 0,
        busy: 0,
        byService: {},
      })
    }
    return rowsByKey.get(key)
  }
  services.forEach((m) => {
    const row = ensure(m.barberId, m.barberName)
    if (!row) return
    row.income += m.amount || 0
    row.count += 1
    const name = m.category || 'Sin concepto'
    row.byService[name] = (row.byService[name] || 0) + (m.amount || 0)
  })
  done.forEach((a) => {
    const row = ensure(a.barberId, a.barberName)
    if (row) row.busy += Math.max(0, (a.endMin || 0) - (a.startMin || 0))
  })

  // Ocupación = minutos atendidos / minutos del horario laboral en los días con actividad
  const activeDays = new Set(done.map((a) => a.date)).size
  const available = Math.max(0, hours.close - hours.open) * activeDays
  const barberRows = [...rowsByKey.values()]
    .filter((r) => r.income > 0 || r.busy > 0)
    .sort((a, b) => b.income - a.income)
    .map((r) => ({
      ...r,
      ticket: r.count ? Math.round(r.income / r.count) : 0,
      occupancy: available ? Math.min(1, r.busy / available) : 0,
    }))
  const maxOf = (key) => Math.max(...barberRows.map((r) => r[key]), 0)
  const maxIncome = maxOf('income')
  const maxTicket = maxOf('ticket')
  const maxOcc = maxOf('occupancy')
  const maxCount = maxOf('count')
  const radarRows = barberRows.map((r) => ({
    ...r,
    // cada eje se mide contra el mejor barbero (0 a 1)
    axes: [
      maxIncome ? r.income / maxIncome : 0,
      maxTicket ? r.ticket / maxTicket : 0,
      maxOcc ? r.occupancy / maxOcc : 0,
      maxCount ? r.count / maxCount : 0,
    ],
  }))

  // Cruce servicio × barbero (los 5 servicios con más ingresos de turnos; el resto, "Otros")
  const svcTop = groupBy(services, (m) => m.category || 'Sin concepto')
    .slice(0, 5)
    .map((r) => r.name)
  const svcLegend = [
    ...svcTop.map((name, i) => ({ name, color: SERVICE_COLORS[i] })),
    { name: 'Otros', color: OTHER_COLOR },
  ]
  const crossRows = barberRows.map((r) => {
    const segments = svcTop.map((name, i) => ({
      name,
      color: SERVICE_COLORS[i],
      amount: r.byService[name] || 0,
    }))
    const rest = r.income - segments.reduce((t, s) => t + s.amount, 0)
    segments.push({ name: 'Otros', color: OTHER_COLOR, amount: rest })
    return { key: r.key, name: r.name, color: r.color, total: r.income, segments }
  })

  // Horarios pico: turnos completados por día de la semana y hora de inicio
  const startHours = done.map((a) => Math.floor((a.startMin || 0) / 60))
  const h0 = Math.min(Math.floor(hours.open / 60), ...startHours)
  const h1 = Math.max(Math.ceil(hours.close / 60) - 1, ...startHours)
  const cols = Array.from({ length: Math.max(0, h1 - h0 + 1) }, (_, i) => h0 + i)
  const grid = Array.from({ length: 7 }, () => cols.map(() => 0))
  done.forEach((a) => {
    grid[dow(a.date)][Math.floor((a.startMin || 0) / 60) - h0] += 1
  })
  let peak = null
  grid.forEach((row, d) =>
    row.forEach((n, i) => {
      if (n > 0 && (!peak || n > peak.count)) peak = { day: d, hour: cols[i], count: n }
    })
  )
  const heatMax = peak?.count || 0

  return {
    income,
    expense,
    serviceCount: services.length,
    unit,
    buckets,
    methods,
    topServices: topServices.slice(0, 8),
    topMax,
    expenseRows: expenseRowsPct,
    barberRows: radarRows,
    svcLegend,
    crossRows,
    heat: { cols, grid, max: heatMax, peak },
  }
}

export const peakText = (peak) =>
  peak ? `${LONG_DAYS[peak.day]} ${hourRange(peak.hour)} (${peak.count} ${peak.count === 1 ? 'turno' : 'turnos'})` : ''

// CSV de los movimientos del período (con BOM y ; como separador para que Excel en español lo abra bien).
export function movementsCsv(movements, barberOf, methodLabel) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['Fecha', 'Tipo', 'Concepto', 'Barbero', 'Cliente', 'Medio de pago', 'Monto', 'Nota']
  const rows = movements
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((m) => [
      m.date.split('-').reverse().join('/'),
      m.type === 'income' ? 'Ingreso' : 'Egreso',
      m.category || '',
      barberOf(m),
      m.clientName || '',
      methodLabel[m.method] || '',
      m.amount || 0,
      m.note || '',
    ])
  return '\ufeff' + [head, ...rows].map((r) => r.map(esc).join(';')).join('\r\n')
}