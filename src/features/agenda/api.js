import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { mine } from '../../lib/scope'
import { addVisit, flushClientStats, readClientStats, removeVisit, visitOf } from '../clients/stats'
import { normalizeStatus } from './status'

const col = (businessId) => collection(db, 'businesses', businessId, 'appointments')
const ref = (businessId, id) => doc(db, 'businesses', businessId, 'appointments', id)

// Un solo día se pide por igualdad: así la consulta del barbero no necesita índice compuesto.
const dates = (from, to) =>
  from === to ? [where('date', '==', from)] : [where('date', '>=', from), where('date', '<=', to)]

export async function listByRange(businessId, from, to) {
  const snap = await getDocs(query(col(businessId), ...dates(from, to), ...mine()))
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
}

export const listByDate = (businessId, date) => listByRange(businessId, date, date)

// Todos los turnos de un cliente (más recientes primero). Una sola lectura por ficha abierta.
export async function listByClient(businessId, clientId) {
  const snap = await getDocs(query(col(businessId), where('clientId', '==', clientId)))
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.startMin - a.startMin)
}

// Lanza un error con `clash` si el horario pisa otro turno del mismo barbero.
// Los turnos cancelados no ocupan horario; con `ignoreDone` tampoco los completados.
export async function checkOverlap(
  businessId,
  date,
  startMin,
  endMin,
  barberId = null,
  excludeId,
  ignoreDone = false
) {
  const day = await listByDate(businessId, date)
  const clash = day.find(
    (a) =>
      a.id !== excludeId &&
      a.status !== 'cancelled' &&
      !(ignoreDone && a.status === 'completed') &&
      (a.barberId ?? null) === barberId &&
      a.startMin < endMin &&
      startMin < a.endMin
  )
  if (clash) throw Object.assign(new Error('overlap'), { clash })
}

export const createAppointment = (businessId, data) =>
  addDoc(col(businessId), {
    status: 'scheduled',
    paymentStatus: 'unpaid',
    paidAmount: 0,
    type: 'appointment',
    ...data, // `type: 'express'` y `status: 'in_progress'` pisan los valores por defecto
    createdAt: serverTimestamp(),
  })

// Si el turno está completado y cambia su cliente, fecha, hora, servicio o barbero, los datos de cobro
// (contadores e historial) se corrigen: salen del cliente anterior y entran en el nuevo (puede ser el mismo).
// Si cambia el nombre del cliente de un turno cobrado, también se actualiza la copia del nombre en su ingreso
// de Caja. Costo extra por edición: 1 lectura (la consulta de ingresos del turno; normalmente vacía o de 1).
export async function updateAppointment(businessId, id, data) {
  const movements =
    'clientName' in data
      ? await getDocs(
        query(
          collection(db, 'businesses', businessId, 'cash_movements'),
          where('appointmentId', '==', id),
          ...mine()
        )
      )
      : null
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(businessId, id))
    const old = snap.exists() ? snap.data() : null
    const next = old ? { ...old, ...data } : null
    const done = old && normalizeStatus(old.status) === 'completed'
    const oldV = done ? visitOf(old) : null
    const newV = done ? visitOf(next) : null
    const changed =
      done &&
      ((next.clientId ?? null) !== (old.clientId ?? null) || JSON.stringify(oldV) !== JSON.stringify(newV))
    let from = null
    let to = null
    if (changed) {
      from = await readClientStats(tx, businessId, old.clientId)
      to =
        (next.clientId ?? null) === (old.clientId ?? null)
          ? from
          : await readClientStats(tx, businessId, next.clientId)
    }
    tx.update(ref(businessId, id), data)
    if (changed) {
      removeVisit(from, id, oldV)
      addVisit(to, id, newV)
      flushClientStats(tx, from)
      if (to !== from) flushClientStats(tx, to)
    }
    if (done && movements && (old.clientName || '') !== (data.clientName || '')) {
      movements.docs.forEach((d) => tx.update(d.ref, { clientName: data.clientName || '' }))
    }
  })
}

export const deleteAppointment = (businessId, id) => deleteDoc(ref(businessId, id))

// Error que se lanza cuando el turno ya cambió de estado (por ejemplo, desde otro dispositivo).
export const stateChanged = () => Object.assign(new Error('state-changed'), { code: 'state-changed' })

// Inicio: Iniciar y Cancelar (Cobrar vive en features/cash/api.js). Cada cambio lee el turno dentro de
// una transacción y solo avanza si sigue en el estado esperado: así dos dispositivos no pisan el mismo turno.
export const startAppointment = (businessId, id) =>
  runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(businessId, id))
    if (!snap.exists() || normalizeStatus(snap.data().status) !== 'scheduled') throw stateChanged()
    tx.update(ref(businessId, id), { status: 'in_progress', startedAt: serverTimestamp() })
  })

export const cancelAppointment = (businessId, id) =>
  runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(businessId, id))
    const status = snap.exists() ? normalizeStatus(snap.data().status) : null
    if (status !== 'scheduled' && status !== 'in_progress') throw stateChanged()
    tx.update(ref(businessId, id), { status: 'cancelled', cancelledAt: serverTimestamp() })
  })

// Escucha en vivo los turnos entre dos fechas (ambas incluidas), ordenados por fecha y hora. Lo usa la Agenda.
export function watchByRange(businessId, from, to, onData, onError) {
  return onSnapshot(
    query(col(businessId), ...dates(from, to), ...mine()),
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
      ),
    onError
  )
}

// Escucha en vivo los turnos de una fecha: llama a `onData(lista)` en cada cambio (propio o de otro dispositivo). Devuelve la función para dejar de escuchar.
export function watchByDate(businessId, date, onData, onError) {
  return onSnapshot(
    query(col(businessId), where('date', '==', date), ...mine()),
    (snap) =>
      onData(
        snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.startMin - b.startMin)
      ),
    onError
  )
}

// Escucha en vivo los turnos en curso de cualquier fecha (los de días anteriores quedan sin cobrar).
export function watchInProgress(businessId, onData, onError) {
  return onSnapshot(
    query(col(businessId), where('status', '==', 'in_progress'), ...mine()),
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError
  )
}

// Turnos en curso de cualquier fecha (normalmente 0 a 3 documentos). Inicio los usa para detectar
// los que quedaron sin cobrar de días anteriores.
export async function listInProgress(businessId) {
  const snap = await getDocs(query(col(businessId), where('status', '==', 'in_progress'), ...mine()))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

// Cancela los turnos agendados que nunca se iniciaron, entre dos fechas (ya pasadas).
// Quedan marcados con `autoCancelled: true` para distinguirlos de una cancelación manual.
export async function expireScheduled(businessId, from, to) {
  const stale = (await listByRange(businessId, from, to)).filter(
    (a) => normalizeStatus(a.status) === 'scheduled'
  )
  for (let i = 0; i < stale.length; i += 400) {
    const batch = writeBatch(db)
    stale.slice(i, i + 400).forEach((a) =>
      batch.update(ref(businessId, a.id), {
        status: 'cancelled',
        cancelledAt: serverTimestamp(),
        autoCancelled: true,
      })
    )
    await batch.commit()
  }
  return stale.length
}