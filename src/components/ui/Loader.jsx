import { LOGOS } from '../../lib/logos'
import styles from './Loader.module.css'

export default function Loader() {
  return (
    <div className={styles.wrap} role="status" aria-label="Cargando">
      <img src={LOGOS.mark} alt="" />
    </div>
  )
}