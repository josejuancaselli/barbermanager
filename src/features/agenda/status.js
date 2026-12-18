export const STATUS_LABEL = {
  scheduled: 'Agendado',
  in_progress: 'En curso',
  completed: 'Completado',
  cancelled: 'Cancelado',
}

const KNOWN = ['in_progress', 'completed', 'cancelled']

// Cualquier otro valor viejo (pending, confirmed, no_show, etc.) cuenta como agendado.
export const normalizeStatus = (s) => (KNOWN.includes(s) ? s : 'scheduled')