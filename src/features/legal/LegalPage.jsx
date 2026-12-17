import styles from './LegalPage.module.css'

// Estructura común de las pantallas legales: título, fecha y contenido.
export default function LegalPage({ title, updated, children }) {
  return (
    <article className={styles.page}>
      <h1>{title}</h1>
      {updated && <p className={styles.updated}>Última actualización: {updated}</p>}
      {children}
    </article>
  )
}