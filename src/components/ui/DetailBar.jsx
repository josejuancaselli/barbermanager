import Icon from './Icon'
import styles from './DetailBar.module.css'

export default function DetailBar({ title, onBack }) {
  return (
    <header className={styles.bar}>
      <button className={styles.back} onClick={onBack} aria-label="Volver">
        <Icon name="chevronLeft" size={24} />
      </button>
      <span>{title}</span>
    </header>
  )
}