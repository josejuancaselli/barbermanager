import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { normalizeStatus } from './status'

const col = (businessId) => collection(db, 'businesses', businessId, 'appointments')
const ref = (businessId, id) => doc(db, 'businesses', businessId, 'appointments', id)

export async function listByRange(businessId, from, to) {
  const snap = await getDocs(
    query(col(businessId), where('date', '>=', from), where('date', '<=', to))
  )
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

export const updateAppointment = (businessId, id, data) => updateDoc(ref(businessId, id), data)

export const deleteAppointment = (businessId, id) => deleteDoc(ref(businessId, id))

// Inicio: Iniciar y Cancelar (Cobrar vive en features/cash/api.js)
export const startAppointment = (businessId, id) =>
  updateDoc(ref(businessId, id), { status: 'in_progress', startedAt: serverTimestamp() })

export const cancelAppointment = (businessId, id) =>
  updateDoc(ref(businessId, id), { status: 'cancelled', cancelledAt: serverTimestamp() })

// Turnos en curso de cualquier fecha (normalmente 0 a 3 documentos). Inicio los usa para detectar
// los que quedaron sin cobrar de días anteriores.
export async function listInProgress(businessId) {
  const snap = await getDocs(query(col(businessId), where('status', '==', 'in_progress')))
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