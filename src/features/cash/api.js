import {
  addDoc,
  collection,
  doc,
  getDocs,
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

export async function listMovementsByDate(businessId, date) {
  const snap = await getDocs(query(movements(businessId), where('date', '==', date)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

// Movimiento manual (venta de gaseosa, pago a proveedor, etc.). Devuelve el movimiento guardado.
export async function addMovement(businessId, data) {
  const movement = { source: 'manual', appointmentId: null, barberId: null, ...data }
  const ref = await addDoc(movements(businessId), { ...movement, createdAt: serverTimestamp() })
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
  await batch.commit()
  return { movement: { id: movementRef.id, ...movement }, endMin }
}