import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'

const col = (businessId) => collection(db, 'businesses', businessId, 'clients')

// Toda alta o edición guarda updatedAt: de ahí se sincronizan los demás dispositivos.
export const createClient = (businessId, data) =>
  addDoc(col(businessId), {
    ...data,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

export const updateClient = (businessId, id, data) =>
  updateDoc(doc(db, 'businesses', businessId, 'clients', id), {
    ...data,
    updatedAt: serverTimestamp(),
  })