import { addDoc, collection, doc, getDocs, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { touchQuietly } from '../settings/api'

const col = (businessId) => collection(db, 'businesses', businessId, 'barbers')

export async function listBarbers(businessId) {
  const snap = await getDocs(col(businessId))
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export async function createBarber(businessId, data) {
  const created = await addDoc(col(businessId), { active: true, ...data, createdAt: serverTimestamp() })
  touchQuietly(businessId)
  return created
}

export async function updateBarber(businessId, id, data) {
  await updateDoc(doc(db, 'businesses', businessId, 'barbers', id), data)
  touchQuietly(businessId)
}