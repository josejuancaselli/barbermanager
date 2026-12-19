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

// Conceptos de egreso que define cada negocio (sueldos, proveedores, alquiler...).
const col = (businessId) => collection(db, 'businesses', businessId, 'expense_categories')
const ref = (businessId, id) => doc(db, 'businesses', businessId, 'expense_categories', id)

export async function listExpenseCategories(businessId) {
  const snap = await getDocs(col(businessId))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

export const createExpenseCategory = (businessId, data) =>
  addDoc(col(businessId), { ...data, createdAt: serverTimestamp() })

export const updateExpenseCategory = (businessId, id, data) => updateDoc(ref(businessId, id), data)

export const deleteExpenseCategory = (businessId, id) => deleteDoc(ref(businessId, id))