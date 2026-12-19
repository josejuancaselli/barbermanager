import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { toDateStr } from '../agenda/time'

export const METHODS = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'transfer', label: 'Transferencia' },
  { value: 'card', label: 'Tarjeta' },
]

export const METHOD_LABEL = Object.fromEntries(METHODS.map((m) => [m.value, m.label]))

const movements = (businessId) => collection(db, 'businesses', businessId, 'cash_movements')

// Aviso de cambios en la caja: todo alta o baja de movimientos actualiza, en el mismo lote, el documento
// `settings/cashSync` (fecha + quién lo hizo). Caja lo escucha (1 lectura por cambio) para mostrar el botón
// "Actualizar" solo cuando otro dispositivo cambió algo. `CLIENT_ID` identifica a esta pestaña.
// Toda escritura nueva sobre cash_movements debe llamar a `touchCash(batch, businessId)`.
const CLIENT_ID = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
const syncRef = (businessId) => doc(db, 'businesses', businessId, 'settings', 'cashSync')
const touchCash = (batch, businessId) =>
  batch.set(syncRef(businessId), { changedAt: serverTimestamp(), by: CLIENT_ID })

// Llama a `onOtherChange` cuando otro dispositivo (u otra pestaña) agregó o eliminó movimientos.
// Devuelve la función para dejar de escuchar. Ignora lo escrito por esta misma pestaña.
export function watchCashChanges(businessId, onOtherChange) {
  let ready = false
  return onSnapshot(
    syncRef(businessId),
    (snap) => {
      if (snap.metadata.hasPendingWrites) return
      if (!ready) {
        ready = true // primera respuesta: punto de partida
        return
      }
      if (snap.data()?.by !== CLIENT_ID) onOtherChange()
    },
    () => {
      // si el aviso falla, el usuario puede seguir usando Caja (sin botón automático)
    }
  )
}

export async function listMovementsByDate(businessId, date) {
  const snap = await getDocs(query(movements(businessId), where('date', '==', date)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

// Movimientos entre dos fechas ('YYYY-MM-DD', ambas incluidas). Una lectura por movimiento.
export async function listMovementsByRange(businessId, from, to) {
  const snap = await getDocs(
    query(movements(businessId), where('date', '>=', from), where('date', '<=', to))
  )
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

// Elimina un movimiento. Si era el cobro de un turno, el turno no se modifica (queda completado).
export async function deleteMovement(businessId, id) {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'businesses', businessId, 'cash_movements', id))
  touchCash(batch, businessId)
  await batch.commit()
}

// Movimiento manual (venta de gaseosa, pago a proveedor, etc.). Devuelve el movimiento guardado.
export async function addMovement(businessId, data) {
  const movement = { source: 'manual', appointmentId: null, barberId: null, ...data }
  const ref = doc(movements(businessId))
  const batch = writeBatch(db)
  batch.set(ref, { ...movement, createdAt: serverTimestamp() })
  touchCash(batch, businessId)
  await batch.commit()
  return { id: ref.id, ...movement }
}

// Al cobrar un turno de hoy antes de que termine su horario, el horario se libera desde el cuarto de
// hora anterior a este momento (redondeado hacia abajo), con un mínimo de 15 minutos de turno.
// Si se cobra después del fin previsto, o es un turno de otro día, el fin no cambia.
export function freedEnd(appointment, now = new Date()) {
  if (appointment.date !== toDateStr(now)) return appointment.endMin
  const floor15 = Math.floor((now.getHours() * 60 + now.getMinutes()) / 15) * 15
  return Math.min(appointment.endMin, Math.max(appointment.startMin + 15, floor15))
}

// Cobrar un turno: en un solo lote deja el turno completado y registra el ingreso en la caja.
// Devuelve { movement, endMin } (endMin = nuevo fin del turno, ver freedEnd).
export async function chargeAppointment(businessId, appointment, { amount, method }) {
  const endMin = freedEnd(appointment)
  const movement = {
    type: 'income',
    source: 'appointment',
    amount,
    method,
    category: appointment.serviceName || 'Corte',
    note: '',
    appointmentId: appointment.id,
    barberId: appointment.barberId ?? null,
    barberName: appointment.barberName || '',
    clientName: appointment.clientName || '',
    date: toDateStr(new Date()),
  }
  const movementRef = doc(movements(businessId))
  const batch = writeBatch(db)
  batch.update(doc(db, 'businesses', businessId, 'appointments', appointment.id), {
    status: 'completed',
    paymentStatus: 'paid',
    paidAmount: amount,
    paymentMethod: method,
    paidAt: serverTimestamp(),
    endMin,
  })
  batch.set(movementRef, { ...movement, createdAt: serverTimestamp() })
  touchCash(batch, businessId)
  await batch.commit()
  return { movement: { id: movementRef.id, ...movement }, endMin }
}