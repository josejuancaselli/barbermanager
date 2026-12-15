export const STATUS_LABEL = {
  scheduled: 'Agendado',
  completed: 'Completado',
  cancelled: 'Cancelado',
  no_show: 'Ausente',
}

// Los turnos viejos pueden tener pending, confirmed o in_progress: cuentan como agendados.
export const normalizeStatus = (s) =>
  s === 'completed' || s === 'cancelled' || s === 'no_show' ? s : 'scheduled'