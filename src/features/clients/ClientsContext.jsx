import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { collection, getDocs, onSnapshot, query, Timestamp, where } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useBusiness } from '../../context/BusinessContext'
import { createClient, deleteClient, updateClient } from './api'

// Clientes del negocio, compartidos por Clientes y la agenda.
// - Primera carga completa (1 lectura por cliente), guardada en el navegador.
// - Después, un listener en vivo solo sobre lo modificado desde la última sincronización.
// - Recarga completa cada 7 días como red de seguridad.
// - La búsqueda se hace en el navegador: no consume lecturas.

const ClientsContext = createContext(null)

// El hook va junto al provider a propósito: la regla solo afecta al refresco en caliente en desarrollo.
// eslint-disable-next-line react-refresh/only-export-components
export const useClients = () => useContext(ClientsContext)

const WEEK = 7 * 24 * 60 * 60 * 1000
const MARGIN = 60 * 1000 // se pide desde un minuto antes de la última sincronización, por seguridad

const cacheKey = (id) => `bm:clients:${id}`

const readCache = (id) => {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(id)))
  } catch {
    return null
  }
}

const writeCache = (id, data) => {
  try {
    localStorage.setItem(cacheKey(id), JSON.stringify(data))
  } catch {
    // sin espacio o almacenamiento bloqueado: la app sigue funcionando sin copia local
  }
}

const clean = (d) => {
  const x = d.data({ serverTimestamps: 'estimate' })
  return {
    id: d.id,
    name: x.name ?? '',
    phone: x.phone ?? '',
    birthDate: x.birthDate ?? '',
    notes: x.notes ?? '',
    deleted: x.deleted === true,
    visits: x.visits ?? 0,
    lastVisit: x.lastVisit ?? '',
    firstVisit: x.firstVisit ?? '',
    spent: x.spent ?? 0,
    serviceCounts: x.serviceCounts ?? {},
    createdAt: x.createdAt?.toMillis() ?? 0,
    updatedAt: x.updatedAt?.toMillis() ?? 0,
  }
}

export function ClientsProvider({ children }) {
  const { business } = useBusiness()
  const bid = business.id
  const [items, setItems] = useState({})
  const [loading, setLoading] = useState(true)
  const meta = useRef({ full: 0, sync: 0 })

  const merge = (list) =>
    setItems((prev) => {
      const next = { ...prev }
      list.forEach((c) => {
        if (c.deleted) delete next[c.id]
        else next[c.id] = { ...next[c.id], ...c }
      })
      return next
    })

  useEffect(() => {
    let off = false
    let unsub = () => { }
    const col = collection(db, 'businesses', bid, 'clients')

    const start = async () => {
      let cache = readCache(bid)
      if (!cache || Date.now() - cache.full > WEEK) {
        const snap = await getDocs(col)
        const list = snap.docs.map(clean)
        const last = Math.max(0, ...list.map((c) => c.updatedAt))
        cache = {
          full: Date.now(),
          sync: last || Date.now() - 10 * MARGIN, // clientes viejos sin updatedAt: se parte de hace 10 min
          items: Object.fromEntries(list.filter((c) => !c.deleted).map((c) => [c.id, c])),
        }
      }
      if (off) return
      meta.current = { full: cache.full, sync: cache.sync }
      setItems(cache.items)
      setLoading(false)

      const q = query(col, where('updatedAt', '>', Timestamp.fromMillis(cache.sync - MARGIN)))
      unsub = onSnapshot(q, (snap) => {
        const changed = snap.docChanges().filter((ch) => ch.type !== 'removed')
        if (!changed.length) return
        const rows = changed.map((ch) => ({ c: clean(ch.doc), pending: ch.doc.metadata.hasPendingWrites }))
        merge(rows.map((r) => r.c))
        const confirmed = rows.filter((r) => !r.pending).map((r) => r.c.updatedAt)
        if (confirmed.length) meta.current.sync = Math.max(meta.current.sync, ...confirmed)
      })
    }

    start().catch(() => setLoading(false))
    return () => {
      off = true
      unsub()
    }
  }, [bid])

  useEffect(() => {
    if (!loading) writeCache(bid, { ...meta.current, items })
  }, [items, loading, bid])

  const add = async (data) => {
    const ref = await createClient(bid, data)
    const now = Date.now()
        const c = { id: ref.id, ...data, visits: 0, lastVisit: '', firstVisit: '', spent: 0, serviceCounts: {}, createdAt: now, updatedAt: now }
    merge([c])
    return c
  }

  const patch = async (id, data) => {
    await updateClient(bid, id, data)
    merge([{ id, ...data }])
  }

  const remove = async (id) => {
    await deleteClient(bid, id)
    merge([{ id, deleted: true }])
  }

  const clients = useMemo(() => Object.values(items), [items])

  return (
    <ClientsContext.Provider value={{ clients, loading, add, patch, remove }}>
      {children}
    </ClientsContext.Provider>
  )
}