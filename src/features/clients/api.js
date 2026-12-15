import { addDoc, collection, doc, getDocs, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'

const col = (businessId) => collection(db, 'businesses', businessId, 'clients')

export async function listClients(businessId) {
  const snap = await getDocs(col(businessId))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

export const createClient = (businessId, data) =>
  addDoc(col(businessId), { ...data, active: true, createdAt: serverTimestamp() })

export const updateClient = (businessId, id, data) =>
  updateDoc(doc(db, 'businesses', businessId, 'clients', id), data)