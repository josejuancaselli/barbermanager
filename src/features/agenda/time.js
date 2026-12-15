const p = (n) => String(n).padStart(2, '0')

export const toDateStr = (d) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`

const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const addDays = (s, n) => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return toDateStr(d)
}

// Lunes de la semana que contiene la fecha s
export const weekStart = (s) => {
  const d = parse(s)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return toDateStr(d)
}

export const dayLabel = (s) => {
  const t = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(parse(s))
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export const dayShort = (s) =>
  new Intl.DateTimeFormat('es-AR', { weekday: 'short' }).format(parse(s)).replace('.', '')

export const dayNum = (s) => parse(s).getDate()

const month = (d) => new Intl.DateTimeFormat('es-AR', { month: 'short' }).format(d).replace('.', '')

export const rangeLabel = (a, b) => {
  const x = parse(a)
  const y = parse(b)
  const from = x.getMonth() !== y.getMonth() ? `${x.getDate()} ${month(x)}` : `${x.getDate()}`
  return `${from} – ${y.getDate()} ${month(y)} ${y.getFullYear()}`
}

export const fmtTime = (min) => `${p(Math.floor(min / 60))}:${p(min % 60)}`

export const parseTime = (s) => {
  const [h, m] = s.split(':').map(Number)
  return h * 60 + m
}