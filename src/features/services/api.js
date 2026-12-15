import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'

const col = (businessId) => collection(db, 'businesses', businessId, 'services')
const ref = (businessId, id) => doc(db, 'businesses', businessId, 'services', id)

export async function listServices(businessId) {
  const snap = await getDocs(col(businessId))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

export const createService = (businessId, data) =>
  addDoc(col(businessId), { ...data, active: true, createdAt: serverTimestamp() })

export const updateService = (businessId, id, data) => updateDoc(ref(businessId, id), data)

export const deleteService = (businessId, id) => deleteDoc(ref(businessId, id))