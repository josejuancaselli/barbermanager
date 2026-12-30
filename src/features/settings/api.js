import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { removeAllAccess } from '../barbers/access'

// Días de la semana, de lunes (0) a domingo (6).
export const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
export const DAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']

// Horario en minutos desde medianoche. `days`: true si ese día se atiende (lunes a domingo).
export const DEFAULT_HOURS = { open: 8 * 60, close: 22 * 60, days: [true, true, true, true, true, true, true] }

const hoursRef = (businessId) => doc(db, 'businesses', businessId, 'settings', 'hours')
const metaRef = (businessId) => doc(db, 'businesses', businessId, 'settings', 'meta')

export async function getHours(businessId) {
  const snap = await getDoc(hoursRef(businessId))
  const hours = { ...DEFAULT_HOURS, ...snap.data() }
  if (!Array.isArray(hours.days) || hours.days.length !== 7) hours.days = DEFAULT_HOURS.days
  return hours
}

// Índice del día (0 = lunes … 6 = domingo) de una fecha 'YYYY-MM-DD'.
export const dayIndex = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  return (new Date(y, m - 1, d).getDay() + 6) % 7
}

// ¿La barbería atiende ese día? (sin dato guardado se considera abierto)
export const isOpenOn = (hours, dateStr) => hours?.days?.[dayIndex(dateStr)] !== false

// Fecha del último cambio de Configuración: toda escritura de Configuración la actualiza.
export const touchSettings = (businessId) =>
  setDoc(metaRef(businessId), { changedAt: serverTimestamp() })

export const touchQuietly = (businessId) => touchSettings(businessId).catch(() => { })

// Escucha la fecha del último cambio (1 lectura al abrir y 1 por cada cambio). Devuelve la función para cortar.
export function watchLastChange(businessId, onData) {
  return onSnapshot(
    metaRef(businessId),
    (snap) => onData(snap.data({ serverTimestamps: 'estimate' })?.changedAt?.toDate() ?? null),
    () => { }
  )
}

export function saveHours(businessId, hours) {
  const batch = writeBatch(db)
  batch.set(hoursRef(businessId), hours)
  batch.set(metaRef(businessId), { changedAt: serverTimestamp() })
  return batch.commit()
}

// Subcolecciones de un negocio (los miembros y el negocio se borran al final).
const DATA = [
  'appointments',
  'cash_movements',
  'client_history',
  'clients',
  'products',
  'expense_categories',
  'services',
  'barbers',
  'settings',
]

// Elimina todos los datos del negocio, el negocio, su membresía y el documento del usuario.
// Cuesta 1 lectura y 1 borrado por documento del negocio.
export async function deleteBusinessData(businessId, userId) {
  await removeAllAccess(businessId)
  for (const name of DATA) {
    const col = collection(db, 'businesses', businessId, name)
    for (; ;) {
      const snap = await getDocs(query(col, limit(400)))
      if (snap.empty) break
      const batch = writeBatch(db)
      snap.docs.forEach((d) => batch.delete(d.ref))
      await batch.commit()
    }
  }
  const batch = writeBatch(db)
  batch.delete(doc(db, 'businesses', businessId, 'members', userId))
  batch.delete(doc(db, 'businesses', businessId))
  batch.delete(doc(db, 'users', userId))
  await batch.commit()
}