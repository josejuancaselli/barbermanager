import { addDays } from '../features/agenda/time'

// Cache por visita de datos descargados por fecha (Caja y Estadísticas).
// Los tramos descargados son una lista de { from, to } ('YYYY-MM-DD', ambos incluidos) sin superposición.

// Parte de un período pedido, devuelve los tramos que todavía no se descargaron.
export const missingParts = (covered, from, to) => {
  let parts = [[from, to]]
  covered.forEach((c) => {
    parts = parts.flatMap(([a, b]) => {
      if (c.to < a || c.from > b) return [[a, b]]
      const out = []
      if (c.from > a) out.push([a, addDays(c.from, -1)])
      if (c.to < b) out.push([addDays(c.to, 1), b])
      return out
    })
  })
  return parts
}

// Suma un tramo descargado y une los que quedan pegados o superpuestos.
export const addCovered = (covered, from, to) => {
  const sorted = [...covered, { from, to }].sort((x, y) => x.from.localeCompare(y.from))
  const out = []
  sorted.forEach((c) => {
    const last = out[out.length - 1]
    if (last && c.from <= addDays(last.to, 1)) {
      if (c.to > last.to) last.to = c.to
    } else {
      out.push({ ...c })
    }
  })
  return out
}

// Une listas de documentos por id (lo nuevo pisa lo anterior).
export const mergeById = (prev, fetched) => {
  const map = new Map(prev.map((m) => [m.id, m]))
  fetched.forEach((m) => map.set(m.id, m))
  return [...map.values()]
}