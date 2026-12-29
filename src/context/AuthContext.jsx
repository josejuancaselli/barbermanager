import { createContext, useContext, useEffect, useState } from 'react'
import {
  EmailAuthProvider,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { doc, setDoc } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'

const AuthContext = createContext(null)

// El hook va junto al provider a propósito: la regla solo afecta al refresco en caliente en desarrollo.
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [, setTick] = useState(0)

  // La copia local de clientes no debe quedar en el dispositivo al cerrar sesión ni al eliminar la cuenta
  const clearLocal = () => {
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('bm:clients:'))
        .forEach((k) => localStorage.removeItem(k))
    } catch {
      // almacenamiento no disponible
    }
  }

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u)
        setLoading(false)
      }),
    []
  )

  const value = {
    user,
    loading,
    login: (email, password) => signInWithEmailAndPassword(auth, email, password),
    loginGoogle: () => signInWithPopup(auth, new GoogleAuthProvider()),
    register: async (name, email, password) => {
      const { user } = await createUserWithEmailAndPassword(auth, email, password)
      await updateProfile(user, { displayName: name })
      await sendEmailVerification(user)
    },
    resendVerification: () => sendEmailVerification(auth.currentUser),
    refresh: async () => {
      await auth.currentUser.reload()
      // El token guardado todavía dice email_verified: false; sin renovarlo, Firestore rechaza las lecturas
      await auth.currentUser.getIdToken(true)
      setTick((t) => t + 1)
    },
    // Cambia el nombre de la persona (Auth y documento del usuario)
    updateName: async (name) => {
      await updateProfile(auth.currentUser, { displayName: name })
      await setDoc(doc(db, 'users', auth.currentUser.uid), { name }, { merge: true })
      setTick((t) => t + 1)
    },
    // Mail de Firebase para elegir una contraseña nueva (sin sesión se pasa el correo escrito)
    resetPassword: (email) => sendPasswordResetEmail(auth, email ?? auth.currentUser.email),
    // Confirma la identidad antes de una acción delicada (contraseña, o ventana de Google)
    reauthenticate: (password) => {
      const u = auth.currentUser
      if (u.providerData.some((p) => p.providerId === 'password')) {
        return reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password))
      }
      return reauthenticateWithPopup(u, new GoogleAuthProvider())
    },
    deleteAccount: async () => {
      await deleteUser(auth.currentUser)
      clearLocal()
    },
    logout: () => {
      clearLocal()
      return signOut(auth)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}