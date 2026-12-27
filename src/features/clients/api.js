import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { historyRef } from './stats'

const col = (businessId) => collection(db, 'businesses', businessId, 'clients')

// Toda alta o edición guarda updatedAt: de ahí se sincronizan los demás dispositivos.
export const createClient = (businessId, data) =>
  addDoc(col(businessId), {
    ...data,
    visits: 0,
    lastVisit: '',
    firstVisit: '',
    spent: 0,
    serviceCounts: {},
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
// registrados no se tocan (conservan clientName). Se borran sus documentos de historial por año
// (desde el año de la primera visita; 1 lectura para saberlo).
export async function deleteClient(businessId, id) {
  const clientRef = doc(db, 'businesses', businessId, 'clients', id)
  const first = (await getDoc(clientRef)).data()?.firstVisit
  const batch = writeBatch(db)
  batch.update(clientRef, {
    deleted: true,
    name: '',
    phone: '',
    birthDate: '',
    notes: '',
    updatedAt: serverTimestamp(),
  })
  if (first) {
    for (let y = Number(first.slice(0, 4)); y <= new Date().getFullYear(); y++) {
      batch.delete(historyRef(businessId, id, y))
    }
  }
  await batch.commit()
}