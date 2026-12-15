export const STATUS_LABEL = {
  scheduled: 'Agendado',
  completed: 'Completado',
}

// Cualquier estado viejo (pending, confirmed, cancelled, etc.) cuenta como agendado.
export const normalizeStatus = (s) => (s === 'completed' ? 'completed' : 'scheduled')