import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import { mine, scope } from '../../lib/scope'
import { stateChanged } from '../agenda/api'
import { normalizeStatus } from '../agenda/status'
import {
  addVisit,
  changeVisitAmount,
  flushClientStats,
  readClientStats,
  removeVisit,
  visitOf,
} from '../clients/stats'
import { toDateStr } from '../agenda/time'

export const METHODS = [
  { value: 'cash', label: 'Efectivo', icon: 'cash' },
  { value: 'transfer', label: 'Transferencia', icon: 'phoneMobile' },
  { value: 'card', label: 'Tarjeta', icon: 'card' },
]

export const METHOD_LABEL = Object.fromEntries(METHODS.map((m) => [m.value, m.label]))

const movements = (businessId) => collection(db, 'businesses', businessId, 'cash_movements')

// Usuario que registra el movimiento (Caja lo muestra en la columna "Cargó")
const author = () => ({
  createdBy: auth.currentUser.uid,
  createdByName: auth.currentUser.displayName ?? '',
})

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
  const snap = await getDocs(query(movements(businessId), where('date', '==', date), ...mine()))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

// Escucha en vivo los movimientos de una fecha (los cobros y movimientos de cualquier dispositivo).
// Devuelve la función para dejar de escuchar. El barbero recibe solo lo cobrado por sus turnos.
export function watchMovementsByDate(businessId, date, onData, onError) {
  return onSnapshot(
    query(movements(businessId), where('date', '==', date), ...mine()),
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((m) => !scope.barberId || m.source === 'appointment')
      ),
    onError
  )
}

// Escucha en vivo los movimientos entre dos fechas (ambas incluidas). Lectura inicial: una por movimiento;
// después, una por cada movimiento agregado, modificado o eliminado. Devuelve la función para dejar de escuchar.
// Cuidado: si el dispositivo pierde conexión más de 30 minutos, al volver se relee todo lo que devuelve.
export function watchMovementsByRange(businessId, from, to, onData, onError) {
  return onSnapshot(
    query(movements(businessId), where('date', '>=', from), where('date', '<=', to)),
    (snap) =>
      onData(
        snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))
      ),
    onError
  )
}

// Movimientos entre dos fechas ('YYYY-MM-DD', ambas incluidas). Una lectura por movimiento.
export async function listMovementsByRange(businessId, from, to) {
  const snap = await getDocs(
    query(movements(businessId), where('date', '>=', from), where('date', '<=', to))
  )
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

// Elimina un movimiento. Si era el cobro de un turno, el turno sigue en la agenda (Completado) pero con
// paidAmount en 0 (la visita del cliente se mantiene, con monto 0 y menos total gastado). Si el turno ya no
// existe, se borra solo el movimiento. Todo en una transacción (lecturas: el turno y el cliente).
export async function deleteMovement(businessId, id, appointmentId = null) {
  const movementRef = doc(db, 'businesses', businessId, 'cash_movements', id)
  const appointmentRef = appointmentId
    ? doc(db, 'businesses', businessId, 'appointments', appointmentId)
    : null
  await runTransaction(db, async (tx) => {
    const snap = appointmentRef ? await tx.get(appointmentRef) : null
    const turno = snap?.exists() ? snap.data() : null
    const paid = turno && normalizeStatus(turno.status) === 'completed' && (turno.paidAmount || 0) > 0
    const stats = paid ? await readClientStats(tx, businessId, turno.clientId) : null
    tx.delete(movementRef)
    if (turno) tx.update(appointmentRef, { paidAmount: 0 })
    if (stats) {
      changeVisitAmount(stats, appointmentId, visitOf(turno), 0)
      flushClientStats(tx, stats)
    }
    touchCash(tx, businessId)
  })
}

// Movimiento manual (venta de gaseosa, pago a proveedor, etc.). Devuelve el movimiento guardado.
export async function addMovement(businessId, data) {
  const movement = { source: 'manual', appointmentId: null, barberId: null, ...data, ...author() }
  const ref = doc(movements(businessId))
  const batch = writeBatch(db)
  batch.set(ref, { ...movement, createdAt: serverTimestamp() })
  touchCash(batch, businessId)
  await batch.commit()
  return { id: ref.id, ...movement }
}

// Elimina un turno y, si estaba cobrado, también su ingreso en la caja (los movimientos con ese
// `appointmentId`), todo en una transacción. Un movimiento manual de Caja no se toca. Si el turno estaba
// completado y tenía cliente, se resta una visita y lo cobrado del total del cliente. Lecturas: la consulta
// (una por movimiento, normalmente 1) más el turno y el cliente.
export async function deleteAppointmentWithCharge(businessId, appointmentId) {
  const found = await getDocs(
    query(movements(businessId), where('appointmentId', '==', appointmentId), ...mine())
  )
  const appointmentRef = doc(db, 'businesses', businessId, 'appointments', appointmentId)
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(appointmentRef)
    const turno = snap.exists() ? snap.data() : null
    const done = turno && normalizeStatus(turno.status) === 'completed'
    const stats = done ? await readClientStats(tx, businessId, turno.clientId) : null
    tx.delete(appointmentRef)
    found.docs.forEach((d) => tx.delete(d.ref))
    if (done && stats) {
      removeVisit(stats, appointmentId, visitOf(turno))
      flushClientStats(tx, stats)
    }
    if (!found.empty) touchCash(tx, businessId)
  })
}

// Al cobrar un turno de hoy antes de que termine su horario, el horario se libera desde el cuarto de
// hora anterior a este momento (redondeado hacia abajo), con un mínimo de 15 minutos de turno.
// Si se cobra después del fin previsto, o es un turno de otro día, el fin no cambia.
export function freedEnd(appointment, now = new Date()) {
  if (appointment.date !== toDateStr(now)) return appointment.endMin
  const floor15 = Math.floor((now.getHours() * 60 + now.getMinutes()) / 15) * 15
  return Math.min(appointment.endMin, Math.max(appointment.startMin + 15, floor15))
}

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
    ...author(),
  }
  const movementRef = doc(movements(businessId))
  const appointmentRef = doc(db, 'businesses', businessId, 'appointments', appointment.id)
  await runTransaction(db, async (tx) => {
    // Primero todas las lecturas (turno y cliente), después las escrituras.
    const snap = await tx.get(appointmentRef)
    const status = snap.exists() ? normalizeStatus(snap.data().status) : null
    if (status !== 'scheduled' && status !== 'in_progress') throw stateChanged()
    const turno = snap.data()
    const stats = await readClientStats(tx, businessId, turno.clientId)

    tx.update(appointmentRef, {
      status: 'completed',
      paymentStatus: 'paid',
      paidAmount: amount,
      paymentMethod: method,
      paidAt: serverTimestamp(),
      endMin,
    })
    tx.set(movementRef, { ...movement, createdAt: serverTimestamp() })
    if (stats) {
      addVisit(stats, appointment.id, visitOf({ ...turno, paidAmount: amount }))
      flushClientStats(tx, stats)
    }
    touchCash(tx, businessId)
  })
  return { movement: { id: movementRef.id, ...movement }, endMin }
}