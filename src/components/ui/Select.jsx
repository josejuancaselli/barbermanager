import { useLayoutEffect, useRef } from 'react'
import Dropdown from './Dropdown'
import Icon from './Icon'
import styles from './Select.module.css'

// Lista de opciones; al abrirse deja a la vista la elegida.
function List({ options, value, onPick }) {
  const box = useRef(null)

  useLayoutEffect(() => {
    const el = box.current.querySelector('[aria-selected="true"]')
    if (el) box.current.scrollTop = el.offsetTop - box.current.clientHeight / 2
  }, [])

  return (
    <div ref={box} className={styles.list} role="listbox">
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          role="option"
          aria-selected={o.value === value}
          className={`${styles.opt} ${o.value === value ? styles.on : ''}`}
          onClick={() => onPick(o.value)}
        >
          {o.color && <i style={{ background: o.color }} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}

// Selector desplegable propio (reemplaza al <select> nativo).
// `options`: [{ value, label, color? }]. `variant`: 'field' (formularios), 'toolbar' (filtros de página) o 'bare' (sin borde, dentro de otra caja).
export default function Select({
  value,
  onChange,
  options,
  label,
  placeholder = '',
  variant = 'field',
  align = 'left',
  className = '',
}) {
  const current = options.find((o) => o.value === value)

  return (
    <Dropdown
      align={align}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          className={`${styles.trigger} ${styles[variant] ?? ''} ${open ? styles.open : ''} ${className}`}
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={toggle}
        >
          {current?.color && <i style={{ background: current.color }} />}
          <span className={current ? '' : styles.placeholder}>{current?.label ?? placeholder}</span>
          <Icon name="chevronDown" size={16} />
        </button>
      )}
    >
      {(close) => (
        <List
          options={options}
          value={value}
          onPick={(v) => {
            onChange(v)
            close()
          }}
        />
      )}
    </Dropdown>
  )
}