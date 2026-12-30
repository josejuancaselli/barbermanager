import { addDoc, collection, doc, getDocs, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { scope } from '../../lib/scope'
import { touchQuietly } from '../settings/api'

const col = (businessId) => collection(db, 'businesses', businessId, 'barbers')

// El administrador también toma cortes: entra en la lista como un barbero más, sin documento en Firestore.
// `name` es lo que se ve en el selector y la agenda; `savedName` es lo que se guarda en turnos y cobros.
const OWNER = { id: 'owner', name: 'Yo', savedName: 'Administrador', color: '#C3C9D5', active: true, owner: true }

export async function listBarbers(businessId) {
  const snap = await getDocs(col(businessId))
  const list = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.name.localeCompare(b.name))
  // El barbero se ve solo a sí mismo: sin selectores, sin filtro y sin otras columnas
  return scope.barberId ? list.filter((b) => b.id === scope.barberId) : [OWNER, ...list]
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