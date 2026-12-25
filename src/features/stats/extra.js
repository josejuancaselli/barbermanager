import { normalizeStatus } from '../agenda/status'
import { LONG_DAYS } from './stats'

const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const dow = (s) => (parse(s).getDay() + 6) % 7 // lunes = 0
const startMs = (s) => parse(s).getTime()
const endMs = (s) => {
  const d = parse(s)
  d.setDate(d.getDate() + 1)
  return d.getTime()
}
const sum = (list) => list.reduce((t, m) => t + (m.amount || 0), 0)

// Agrupa ingresos por concepto: monto y cantidad, de mayor a menor.
function byConcept(list) {
  const map = new Map()
  list.forEach((m) => {
    const name = m.category || 'Sin concepto'
    const row = map.get(name) ?? { name, amount: 0, count: 0 }
    row.amount += m.amount || 0
    row.count += 1
    map.set(name, row)
  })
  return [...map.values()].sort((a, b) => b.amount - a.amount || b.count - a.count)
}

// Franjas de edad: de 15 a 20, de 21 a 25 y de a 5 años hasta 65, más "Hasta 14" y "Más de 65".
const AGE_BANDS = [
  { label: 'Hasta 14', max: 14 },
  { label: '15 a 20', max: 20 },
  { label: '21 a 25', max: 25 },
  { label: '26 a 30', max: 30 },
  { label: '31 a 35', max: 35 },
  { label: '36 a 40', max: 40 },
  { label: '41 a 45', max: 45 },
  { label: '46 a 50', max: 50 },
  { label: '51 a 55', max: 55 },
  { label: '56 a 60', max: 60 },
  { label: '61 a 65', max: 65 },
  { label: 'Más de 65', max: Infinity },
]

// Edad cumplida a la fecha `date` (YYYY-MM-DD) según la fecha de nacimiento (YYYY-MM-DD).
function ageAt(birth, date) {
  const [by, bm, bd] = birth.split('-').map(Number)
  const [y, m, d] = date.split('-').map(Number)
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0)
}

// Datos extra de Estadísticas: KPIs, ingresos por tipo, cancelaciones, horas flojas y clientes.
// `base` es el resultado de computeStats (se reutilizan barberRows, heat, income y expense).
export function computeExtra({ movements, appointments, clients, barbers, hours, from, to, base }) {
  const moves = movements.filter((m) => m.date >= from && m.date <= to)
  const apps = appointments.filter((a) => a.date >= from && a.date <= to)
  const incomes = moves.filter((m) => m.type === 'income')
  const done = apps.filter((a) => normalizeStatus(a.status) === 'completed')
  // Los turnos que el sistema cancela solo (por no cerrarse) no son cancelaciones reales.
  const cancelled = apps.filter((a) => normalizeStatus(a.status) === 'cancelled' && !a.autoCancelled)

  // KPIs
  const serviceIncome = sum(incomes.filter((m) => m.source === 'appointment'))
  const serviceMoves = incomes.filter((m) => m.source === 'appointment')
  const otherMoves = incomes.filter((m) => m.source !== 'appointment')
  const ticket = base.serviceCount ? Math.round(serviceIncome / base.serviceCount) : 0
  const cancelBase = cancelled.length + done.length
  const cancelRate = cancelBase ? Math.round((cancelled.length / cancelBase) * 100) : null
  const activeDays = new Set(done.map((a) => a.date)).size
  const available = Math.max(0, hours.close - hours.open) * activeDays
  const people = base.barberRows.length
  const busy = base.barberRows.reduce((t, r) => t + r.busy, 0)
  const occupancy = available && people ? Math.min(1, busy / (available * people)) : 0

  // Cancelaciones por barbero y por día de la semana
  const byBarber = new Map()
  const byDay = Array.from({ length: 7 }, () => 0)
  cancelled.forEach((a) => {
    const key = a.barberId || a.barberName || 'Sin barbero'
    const name = barbers.find((b) => b.id === a.barberId)?.name || a.barberName || 'Sin barbero'
    const row = byBarber.get(key) ?? { name, count: 0 }
    row.count += 1
    byBarber.set(key, row)
    byDay[dow(a.date)] += 1
  })
  const cancelBarbers = [...byBarber.values()].sort((a, b) => b.count - a.count)
  const cancelDays = byDay
    .map((count, d) => ({ name: LONG_DAYS[d][0].toUpperCase() + LONG_DAYS[d].slice(1), count }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count)

  // Horas y día con menos movimiento (solo sobre los días de la semana con turnos)
  const { cols, grid } = base.heat
  const dayTotals = grid.map((row) => row.reduce((t, n) => t + n, 0))
  const activeWeekdays = dayTotals.map((t, d) => (t > 0 ? d : -1)).filter((d) => d >= 0)
  const open = Math.floor(hours.open / 60)
  const close = Math.ceil(hours.close / 60)
  const hourTotals = cols
    .map((h, i) => ({ hour: h, total: activeWeekdays.reduce((t, d) => t + grid[d][i], 0) }))
    .filter((x) => x.hour >= open && x.hour < close)
  const quietHours =
    hourTotals.length >= 4
      ? [...hourTotals]
          .sort((a, b) => a.total - b.total || a.hour - b.hour)
          .slice(0, 3)
          .map((x) => x.hour)
          .sort((a, b) => a - b)
      : []
  const quietDay =
    activeWeekdays.length >= 2
      ? activeWeekdays.reduce((best, d) => (dayTotals[d] < dayTotals[best] ? d : best), activeWeekdays[0])
      : null

  // Clientes: nuevos (dados de alta en el período) y existentes entre los atendidos
  const t0 = startMs(from)
  const t1 = endMs(to)
  const created = new Map(clients.map((c) => [c.id, c.createdAt]))
  const visits = new Map()
  done.forEach((a) => {
    if (a.clientId) visits.set(a.clientId, (visits.get(a.clientId) || 0) + 1)
  })
  const served = visits.size
  const newServed = [...visits.keys()].filter((id) => {
    const t = created.get(id)
    return t >= t0 && t < t1
  }).length
  const returning = [...visits.values()].filter((n) => n >= 2).length

  // Edades de los clientes atendidos en el período (a la fecha de fin del período)
  const byId = new Map(clients.map((c) => [c.id, c]))
  const ageCounts = AGE_BANDS.map((b) => ({ name: b.label, count: 0 }))
  let withoutBirth = 0
  visits.forEach((_n, id) => {
    const birth = byId.get(id)?.birthDate
    const age = birth ? ageAt(birth, to) : null
    if (age === null || age < 0 || age > 120) {
      withoutBirth += 1
      return
    }
    ageCounts[AGE_BANDS.findIndex((b) => age <= b.max)].count += 1
  })
  // Se recortan las franjas vacías de los extremos.
  const first = ageCounts.findIndex((r) => r.count > 0)
  const last = ageCounts.length - 1 - [...ageCounts].reverse().findIndex((r) => r.count > 0)
  const ages = first === -1 ? [] : ageCounts.slice(first, last + 1)
  const visitCount = [...visits.values()].reduce((t, n) => t + n, 0)

  return {
    ticket,
    completed: done.length,
    cancelled: cancelled.length,
    cancelRate,
    occupancy,
    net: base.income - base.expense,
    incomeTypes: {
      services: { amount: serviceIncome, count: serviceMoves.length, rows: byConcept(serviceMoves).slice(0, 8) },
      other: { amount: sum(otherMoves), count: otherMoves.length, rows: byConcept(otherMoves).slice(0, 8) },
    },
    cancelBarbers,
    cancelDays,
    quiet: {
      hours: quietHours.map((h) => `${h}–${h + 1} hs`),
      day: quietDay === null ? '' : LONG_DAYS[quietDay],
    },
    clients: {
      served,
      newServed,
      existing: served - newServed,
      registered: clients.filter((c) => c.createdAt >= t0 && c.createdAt < t1).length,
      returningPct: served ? Math.round((returning / served) * 100) : 0,
      perClient: served ? visitCount / served : 0,
      withoutClient: done.filter((a) => !a.clientId).length,
      ages,
      withoutBirth,
    },
  }
}