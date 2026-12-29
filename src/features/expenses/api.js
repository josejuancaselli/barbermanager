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
import { touchQuietly } from '../settings/api'

// Conceptos de egreso que define cada negocio (sueldos, proveedores, alquiler...).
const col = (businessId) => collection(db, 'businesses', businessId, 'expense_categories')
const ref = (businessId, id) => doc(db, 'businesses', businessId, 'expense_categories', id)

export async function listExpenseCategories(businessId) {
  const snap = await getDocs(col(businessId))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

export async function createExpenseCategory(businessId, data) {
  const created = await addDoc(col(businessId), { ...data, createdAt: serverTimestamp() })
  touchQuietly(businessId)
  return created
}

export async function updateExpenseCategory(businessId, id, data) {
  await updateDoc(ref(businessId, id), data)
  touchQuietly(businessId)
}

export async function deleteExpenseCategory(businessId, id) {
  await deleteDoc(ref(businessId, id))
  touchQuietly(businessId)
}