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
} from 'firebase/firestore'
import { db } from '../../lib/firebase'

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

// Un turno cancelado o ausente no ocupa el horario.
export const isActive = (a) => a.status !== 'cancelled' && a.status !== 'no_show'

// Lanza un error con `clash` si el horario pisa otro turno del mismo barbero.
export async function checkOverlap(businessId, date, startMin, endMin, barberId = null) {
  const day = await listByDate(businessId, date)
  const clash = day.find(
    (a) =>
      isActive(a) &&
      (a.barberId ?? null) === barberId &&
      a.startMin < endMin &&
      startMin < a.endMin
  )
  if (clash) throw Object.assign(new Error('overlap'), { clash })
}

export const createAppointment = (businessId, data) =>
  addDoc(col(businessId), {
    ...data,
    status: 'scheduled',
    paymentStatus: 'pending',
    paidAmount: 0,
    type: 'appointment',
    createdAt: serverTimestamp(),
  })

export const updateAppointment = (businessId, id, data) => updateDoc(ref(businessId, id), data)

export const deleteAppointment = (businessId, id) => deleteDoc(ref(businessId, id))