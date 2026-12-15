import { addDoc, collection, doc, getDocs, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'

const col = (businessId) => collection(db, 'businesses', businessId, 'barbers')

export async function listBarbers(businessId) {
  const snap = await getDocs(col(businessId))
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export const createBarber = (businessId, data) =>
  addDoc(col(businessId), { active: true, ...data, createdAt: serverTimestamp() })

export const updateBarber = (businessId, id, data) =>
  updateDoc(doc(db, 'businesses', businessId, 'barbers', id), data)