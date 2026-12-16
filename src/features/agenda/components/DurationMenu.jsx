import { useState } from 'react'
import Icon from '../../../components/ui/Icon'
import { formatDuration } from '../../../utils/format'
import styles from './DurationMenu.module.css'

const MAIN = [15, 30, 45, 60]
const MORE = [75, 90, 105, 120]

const label = (d) => (d === 60 ? '1 hora' : d < 60 ? `${d} minutos` : formatDuration(d))

// Opciones de duración: 15, 30, 45 y 1 hora; "Ver más" muestra el resto.
// Se monta al abrir el desplegable, así que siempre arranca resumido (salvo que el valor actual sea largo).
export default function DurationMenu({ value, onPick }) {
  const [all, setAll] = useState(!MAIN.includes(value))
  const list = all
    ? [...new Set([...MAIN, ...MORE, value])].sort((a, b) => a - b)
    : MAIN

  return (
    <div className={styles.list} role="listbox" aria-label="Duración">
      {list.map((d) => (
        <button
          type="button"
          key={d}
          role="option"
          aria-selected={d === value}
          className={`${styles.opt} ${d === value ? styles.on : ''}`}
          onClick={() => onPick(d)}
        >
          {label(d)}
        </button>
      ))}
      {!all && (
        <button type="button" className={styles.more} onClick={() => setAll(true)}>
          Ver más
          <Icon name="chevronDown" size={16} />
        </button>
      )}
    </div>
  )
}