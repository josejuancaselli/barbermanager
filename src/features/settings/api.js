import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'

// Horario en minutos desde medianoche.
export const DEFAULT_HOURS = { open: 8 * 60, close: 22 * 60 }

const hoursRef = (businessId) => doc(db, 'businesses', businessId, 'settings', 'hours')

export async function getHours(businessId) {
  const snap = await getDoc(hoursRef(businessId))
  return { ...DEFAULT_HOURS, ...snap.data() }
}

export const saveHours = (businessId, hours) => setDoc(hoursRef(businessId), hours)