import { where } from 'firebase/firestore'

// Barbero logueado: las consultas de turnos y cobros piden solo lo suyo. null = administrador (ve todo).
export const scope = { barberId: null }

export const setScope = (barberId) => {
  scope.barberId = barberId
}

// Condición que se suma a las consultas
export const mine = () => (scope.barberId ? [where('barberId', '==', scope.barberId)] : [])