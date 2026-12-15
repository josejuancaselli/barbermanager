import styles from './Button.module.css'

export default function Button({ primary, danger, className = '', ...props }) {
  return (
    <button
      className={`${styles.btn} ${primary ? styles.primary : ''} ${danger ? styles.danger : ''} ${className}`}
      {...props}
    />
  )
}