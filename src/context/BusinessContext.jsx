import { createContext, useContext, useEffect, useState } from 'react'
import { signOut } from 'firebase/auth'
import { collection, doc, getDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import { touchQuietly } from '../features/settings/api'
import { useAuth } from './AuthContext'

const BusinessContext = createContext(null)

// El hook va junto al provider a propósito: la regla solo afecta al refresco en caliente en desarrollo.
// eslint-disable-next-line react-refresh/only-export-components
export const useBusiness = () => useContext(BusinessContext)

export function BusinessProvider({ children }) {
  const { user } = useAuth()
  const [business, setBusiness] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const read = () => getDoc(doc(db, 'users', user.uid))
    const load = async () => {
      try {
        let userSnap
        try {
          userSnap = await read()
        } catch (e) {
          if (e.code !== 'permission-denied') throw e
          // El token puede ser anterior a la verificación del correo: se renueva y se reintenta una vez
          await auth.currentUser.getIdToken(true)
          userSnap = await read()
        }
        const id = userSnap.data()?.businessId
        if (id) {
          const snap = await getDoc(doc(db, 'businesses', id))
          setBusiness({ id, ...snap.data() })
        }
        setLoading(false)
      } catch {
        // Sin datos no se puede seguir: se cierra la sesión para volver al ingreso en vez de quedar cargando
        signOut(auth)
      }
    }
    load()
  }, [user.uid])

  const createBusiness = async (name) => {
    const ref = doc(collection(db, 'businesses'))
    const data = {
      name,
      ownerId: user.uid,
      country: 'Argentina',
      currency: 'ARS',
      timezone: 'America/Argentina/Buenos_Aires',
      active: true,
      createdAt: serverTimestamp(),
    }
    const batch = writeBatch(db)
    batch.set(ref, data)
    batch.set(doc(db, 'businesses', ref.id, 'members', user.uid), {
      role: 'owner',
      createdAt: serverTimestamp(),
    })
    batch.set(doc(db, 'users', user.uid), {
      name: user.displayName ?? '',
      email: user.email,
      businessId: ref.id,
      createdAt: serverTimestamp(),
    })
    await batch.commit()
    setBusiness({ id: ref.id, ...data })
  }

  // Datos editables del negocio (nombre, país).
  const updateBusiness = async (data) => {
    await updateDoc(doc(db, 'businesses', business.id), data)
    setBusiness((b) => ({ ...b, ...data }))
    touchQuietly(business.id)
  }

  return (
    <BusinessContext.Provider value={{ business, loading, createBusiness, updateBusiness }}>
      {children}
    </BusinessContext.Provider>
  )
}