import { createContext, useContext, useEffect, useState } from 'react'
import { collection, doc, getDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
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
    const load = async () => {
      const userSnap = await getDoc(doc(db, 'users', user.uid))
      const id = userSnap.data()?.businessId
      if (id) {
        const snap = await getDoc(doc(db, 'businesses', id))
        setBusiness({ id, ...snap.data() })
      }
      setLoading(false)
    }
    load()
  }, [user.uid])

  const createBusiness = async (name) => {
    const ref = doc(collection(db, 'businesses'))
    const data = {
      name,
      ownerId: user.uid,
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

  const renameBusiness = async (name) => {
    await updateDoc(doc(db, 'businesses', business.id), { name })
    setBusiness((b) => ({ ...b, name }))
  }

  return (
    <BusinessContext.Provider value={{ business, loading, createBusiness, renameBusiness }}>
      {children}
    </BusinessContext.Provider>
  )
}