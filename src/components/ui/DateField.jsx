import Calendar from './Calendar'
import Dropdown from './Dropdown'
import Icon from './Icon'
import styles from './DateField.module.css'

const dmy = (s) => s.split('-').reverse().join('/')

// Botón con la fecha elegida que abre un calendario. `value` y `onChange(date)` usan 'YYYY-MM-DD'.
export default function DateField({ label, value, onChange }) {
  return (
    <Dropdown
      trigger={({ open, toggle }) => (
        <button
          type="button"
          className={`${styles.btn} ${open ? styles.open : ''}`}
          onClick={toggle}
          aria-label={label}
        >
          <Icon name="calendar" size={16} />
          <span>
            {label}: {dmy(value)}
          </span>
          <Icon name="chevronDown" size={16} />
        </button>
      )}
    >
      {(close) => (
        <Calendar
          value={value}
          onSelect={(d) => {
            onChange(d)
            close()
          }}
        />
      )}
    </Dropdown>
  )
}