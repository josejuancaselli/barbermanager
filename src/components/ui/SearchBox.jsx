import Icon from './Icon'
import styles from './SearchBox.module.css'

// Barra de búsqueda en píldora: se expande al enfocarla, muestra "N de M" y una X para limpiar.
// `onChange` recibe el texto. `width` y `focusWidth` (CSS) fijan el ancho en reposo y enfocada;
// `fill` la deja siempre a todo el ancho; `height` cambia el alto; `count`: { found, total }.
export default function SearchBox({
  value,
  onChange,
  placeholder = 'Buscar...',
  label,
  width,
  focusWidth,
  height,
  fill = false,
  count,
  className = '',
}) {
  const style = {}
  if (width) style['--sb-w'] = width
  if (focusWidth) style['--sb-wf'] = focusWidth
  if (height) style['--sb-h'] = height

  return (
    <label className={`${styles.box} ${fill ? styles.fill : ''} ${className}`} style={style}>
      <Icon name="search" size={20} />
      <input
        className={styles.input}
        type="search"
        aria-label={label ?? placeholder}
        placeholder={placeholder}
        value={value}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      {count && (
        <small className={styles.count}>
          {count.found} de {count.total}
        </small>
      )}
      {value && (
        <button type="button" className={styles.clear} aria-label="Limpiar búsqueda" onClick={() => onChange('')}>
          <Icon name="close" size={16} />
        </button>
      )}
    </label>
  )
}