import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'

const col = (businessId) => collection(db, 'businesses', businessId, 'clients')

// Toda alta o edición guarda updatedAt: de ahí se sincronizan los demás dispositivos.
export const createClient = (businessId, data) =>
  addDoc(col(businessId), {
    ...data,
    visits: 0,
    
    lastVisit: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

export const updateClient = (businessId, id, data) =>
  updateDoc(doc(db, 'businesses', businessId, 'clients', id), {
    ...data,
    updatedAt: serverTimestamp(),
  })

// Borrado lógico: el documento queda como marca (deleted: true) con los datos personales vaciados,
// así el listener de updatedAt lo propaga a los demás dispositivos. Los turnos y cobros ya
// registrados no se tocan (conservan clientName).
export const deleteClient = (businessId, id) =>
  updateDoc(doc(db, 'businesses', businessId, 'clients', id), {
    deleted: true,
    name: '',
    phone: '',
    birthDate: '',
    notes: '',
    updatedAt: serverTimestamp(),
  })