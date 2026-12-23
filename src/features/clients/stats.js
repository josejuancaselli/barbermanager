import { doc, serverTimestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'

// Datos guardados en cada cliente: visits (turnos completados con ese cliente) y lastVisit
// ('YYYY-MM-DD', fecha del último turno). Los mantienen las transacciones de cobrar, eliminar turnos
// y cambiar el cliente de un turno completado. El total gastado no se guarda: la ficha lo suma de los turnos.
// Un cliente sin el campo `visits` (anterior a este cambio) no se mantiene.

const clientRef = (businessId, id) => doc(db, 'businesses', businessId, 'clients', id)

// Lee los datos del cliente dentro de una transacción (las lecturas van antes que las escrituras).
// Devuelve null si no hay cliente, no existe o todavía no tiene datos calculados.
export async function readClientStats(tx, businessId, clientId) {
  if (!clientId) return null
  const snap = await tx.get(clientRef(businessId, clientId))
  if (!snap.exists()) return null
  const d = snap.data()
  if (d.visits === undefined) return null
  return { ref: snap.ref, visits: d.visits || 0, last: d.lastVisit || '' }
}

// Suma o resta visitas al cliente leído con readClientStats (visits puede ser negativo).
// `date` solo se usa al sumar una visita: la última visita es la fecha más reciente.
export function applyClientStats(tx, stats, { visits, date = '' }) {
  if (!stats) return
  const nextVisits = Math.max(0, stats.visits + visits)
  let last = stats.last
  if (visits > 0 && date > last) last = date
  if (nextVisits === 0) last = ''
  tx.update(stats.ref, {
    visits: nextVisits,
    lastVisit: last,
    updatedAt: serverTimestamp(),
  })
}