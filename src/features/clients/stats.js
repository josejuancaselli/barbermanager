import { deleteField, doc, getDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'

// Datos de cobro guardados en cada cliente (los mantienen las transacciones de cobrar, eliminar turnos,
// eliminar un cobro desde Caja y editar un turno ya cobrado):
//   visits, lastVisit, firstVisit ('YYYY-MM-DD'), spent (total gastado) y serviceCounts ({ servicio: veces }).
// El historial de visitas vive aparte, un documento por cliente y año: `client_history/{clientId}_{año}`
// con `v: { [idDelTurno]: { d: fecha, t: horaInicio, s: servicio, b: barbero, a: monto } }`.
// La ficha lee 1 documento por año (no uno por turno). Un cliente sin el campo `visits` no se mantiene.

const clientRef = (businessId, id) => doc(db, 'businesses', businessId, 'clients', id)
export const historyRef = (businessId, clientId, year) =>
  doc(db, 'businesses', businessId, 'client_history', `${clientId}_${year}`)

// Copia compacta de un turno completado para el historial del cliente.
export const visitOf = (a) => ({
  d: a.date,
  t: a.startMin ?? 0,
  s: a.serviceName || '',
  b: a.barberName || '',
  a: a.paidAmount || 0,
})

// Lee el cliente dentro de una transacción (las lecturas van antes que las escrituras).
// Devuelve null si no hay cliente, no existe, fue eliminado o todavía no tiene datos calculados.
export async function readClientStats(tx, businessId, clientId) {
  if (!clientId) return null
  const snap = await tx.get(clientRef(businessId, clientId))
  if (!snap.exists()) return null
  const d = snap.data()
  if (d.visits === undefined || d.deleted) return null
  return {
    ref: snap.ref,
    businessId,
    clientId,
    visits: d.visits || 0,
    last: d.lastVisit || '',
    first: d.firstVisit || '',
    spent: d.spent || 0,
    counts: { ...(d.serviceCounts || {}) },
    years: new Map(), // año -> { idTurno: visita | deleteField() } pendientes de escribir
  }
}

const queue = (stats, date, id, value) => {
  const year = date.slice(0, 4)
  if (!stats.years.has(year)) stats.years.set(year, {})
  stats.years.get(year)[id] = value // la última operación sobre un turno pisa a las anteriores
}

// Suma una visita (v viene de visitOf) al cliente leído con readClientStats.
export function addVisit(stats, id, v) {
  if (!stats) return
  stats.visits += 1
  if (v.d > stats.last) stats.last = v.d
  if (!stats.first || v.d < stats.first) stats.first = v.d
  stats.spent += v.a
  if (v.s) stats.counts[v.s] = (stats.counts[v.s] || 0) + 1
  queue(stats, v.d, id, v)
}

// Resta una visita. Si el cliente se queda sin visitas, se limpian todos sus datos de cobro.
export function removeVisit(stats, id, v) {
  if (!stats) return
  stats.visits = Math.max(0, stats.visits - 1)
  stats.spent = Math.max(0, stats.spent - v.a)
  if (v.s && stats.counts[v.s]) {
    stats.counts[v.s] -= 1
    if (stats.counts[v.s] <= 0) delete stats.counts[v.s]
  }
  if (stats.visits === 0) Object.assign(stats, { last: '', first: '', spent: 0, counts: {} })
  queue(stats, v.d, id, deleteField())
}

// El cobro de la visita pasó a otro monto (por ejemplo, 0 al eliminar el ingreso desde Caja).
export function changeVisitAmount(stats, id, v, amount) {
  if (!stats) return
  stats.spent = Math.max(0, stats.spent - v.a + amount)
  queue(stats, v.d, id, { ...v, a: amount })
}

// Escribe el cliente y los documentos de historial pendientes (todo dentro de la transacción).
export function flushClientStats(tx, stats) {
  if (!stats) return
  tx.update(stats.ref, {
    visits: stats.visits,
    lastVisit: stats.last,
    firstVisit: stats.first,
    spent: stats.spent,
    serviceCounts: stats.counts,
    updatedAt: serverTimestamp(),
  })
  stats.years.forEach((v, year) => {
    tx.set(
      historyRef(stats.businessId, stats.clientId, year),
      { clientId: stats.clientId, year: Number(year), v },
      { merge: true }
    )
  })
}

// Visitas de un año (1 lectura), de la más reciente a la más antigua. Lo usa la ficha.
export async function readHistoryYear(businessId, clientId, year) {
  const snap = await getDoc(historyRef(businessId, clientId, year))
  return Object.entries(snap.data()?.v || {})
    .map(([id, e]) => ({ id, ...e }))
    .sort((a, b) => b.d.localeCompare(a.d) || b.t - a.t)
}