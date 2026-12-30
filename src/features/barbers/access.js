import { deleteApp, initializeApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  inMemoryPersistence,
  sendEmailVerification,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'

export const MAX_ACCESS = 2

const businessRef = (businessId) => doc(db, 'businesses', businessId)
const memberRef = (businessId, uid) => doc(db, 'businesses', businessId, 'members', uid)
const barberRef = (businessId, id) => doc(db, 'businesses', businessId, 'barbers', id)

// Crea la cuenta en una segunda instancia de Firebase para no cerrar la sesión del administrador.
// Si el correo ya tiene cuenta (acceso quitado antes), entra con la contraseña para recuperar su id.
async function getAccount(name, email, password) {
  const app = initializeApp(auth.app.options, `access-${Date.now()}`)
  const second = getAuth(app)
  try {
    await setPersistence(second, inMemoryPersistence)
    let cred
    try {
      cred = await createUserWithEmailAndPassword(second, email, password)
      await updateProfile(cred.user, { displayName: name })
    } catch (e) {
      if (e.code !== 'auth/email-already-in-use') throw e
      cred = await signInWithEmailAndPassword(second, email, password)
    }
    if (!cred.user.emailVerified) await sendEmailVerification(cred.user).catch(() => {})
    return cred.user.uid
  } finally {
    await signOut(second).catch(() => {})
    await deleteApp(app)
  }
}

export async function grantAccess(businessId, barber, email, password) {
  const uid = await getAccount(barber.name, email, password)
  const batch = writeBatch(db)
  batch.update(businessRef(businessId), { barberUids: arrayUnion(uid) })
  batch.set(memberRef(businessId, uid), { role: 'barber', barberId: barber.id, createdAt: serverTimestamp() })
  batch.set(doc(db, 'users', uid), {
    name: barber.name,
    email,
    businessId,
    role: 'barber',
    createdAt: serverTimestamp(),
  })
  batch.update(barberRef(businessId, barber.id), { uid, email, accessOff: deleteField() })
  await batch.commit()
}

// Quita el acceso pero recuerda la cuenta (uid y correo) para poder devolverlo sin contraseña.
export function revokeAccess(businessId, barber) {
  const batch = writeBatch(db)
  batch.update(businessRef(businessId), { barberUids: arrayRemove(barber.uid) })
  batch.delete(memberRef(businessId, barber.uid))
  batch.update(barberRef(businessId, barber.id), { accessOff: true })
  return batch.commit()
}

export function restoreAccess(businessId, barber) {
  const batch = writeBatch(db)
  batch.update(businessRef(businessId), { barberUids: arrayUnion(barber.uid) })
  batch.set(memberRef(businessId, barber.uid), {
    role: 'barber',
    barberId: barber.id,
    createdAt: serverTimestamp(),
  })
  batch.update(barberRef(businessId, barber.id), { accessOff: deleteField() })
  return batch.commit()
}

// Elimina al barbero: sale de las listas y pierde el acceso. El documento queda marcado para que sus turnos
// pasados conserven nombre y color. No se puede si tiene turnos pendientes (error `has-pending`).
export async function deleteBarber(businessId, barber) {
  const pending = await getDocs(
    query(
      collection(db, 'businesses', businessId, 'appointments'),
      where('barberId', '==', barber.id),
      where('status', 'in', ['scheduled', 'in_progress']),
      limit(1)
    )
  )
  if (!pending.empty) throw Object.assign(new Error('has-pending'), { code: 'has-pending' })
  const batch = writeBatch(db)
  if (barber.uid) {
    batch.update(businessRef(businessId), { barberUids: arrayRemove(barber.uid) })
    batch.delete(memberRef(businessId, barber.uid))
  }
  batch.update(barberRef(businessId, barber.id), { deleted: true, active: false })
  await batch.commit()
}

// Al eliminar el negocio: quita los accesos de barberos.
export async function removeAllAccess(businessId) {
  const snap = await getDocs(collection(db, 'businesses', businessId, 'barbers'))
  const uids = [...new Set(snap.docs.map((d) => d.data().uid).filter(Boolean))]
  if (!uids.length) return
  const batch = writeBatch(db)
  uids.forEach((uid) => {
    batch.delete(memberRef(businessId, uid))
    batch.delete(doc(db, 'users', uid))
  })
  await batch.commit()
}