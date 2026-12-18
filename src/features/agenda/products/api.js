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

// "Otros": artículos que se venden además de los servicios (gaseosa, café, cremas...).
const col = (businessId) => collection(db, 'businesses', businessId, 'products')
const ref = (businessId, id) => doc(db, 'businesses', businessId, 'products', id)

export async function listProducts(businessId) {
  const snap = await getDocs(col(businessId))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

export const createProduct = (businessId, data) =>
  addDoc(col(businessId), { ...data, active: true, createdAt: serverTimestamp() })

export const updateProduct = (businessId, id, data) => updateDoc(ref(businessId, id), data)

export const deleteProduct = (businessId, id) => deleteDoc(ref(businessId, id))