import { addDays } from '../agenda/time'

const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

// Día ('MM-DD') en que se festeja el cumpleaños en el año y. El 29/02 se festeja el 28/02 en años no bisiestos.
const dayOf = (birth, year) => {
  const md = birth.slice(5, 10)
  return md === '02-29' && !isLeap(year) ? '02-28' : md
}

// Clientes que cumplen años en la fecha 'YYYY-MM-DD'. Usa los clientes ya cargados: no consume lecturas.
export const birthdaysOn = (clients, date) => {
  const year = Number(date.slice(0, 4))
  const md = date.slice(5)
  return clients.filter((c) => c.birthDate && dayOf(c.birthDate, year) === md)
}

// Cumpleaños desde `from` hasta `days` días después, en orden: [{ client, date, age }]
export const upcomingBirthdays = (clients, from, days = 7) => {
  const list = []
  for (let i = 0; i <= days; i++) {
    const date = addDays(from, i)
    for (const client of birthdaysOn(clients, date)) {
      const age = Number(date.slice(0, 4)) - Number(client.birthDate.slice(0, 4))
      list.push({ client, date, age })
    }
  }
  return list
}