import Icon from '../../../components/ui/Icon'
import styles from './NewChooser.module.css'

// Paso previo en celular: elegir entre turno express y turno agendado.
export default function NewChooser({ onExpress, onSchedule }) {
  return (
    <div className={styles.box}>
      <button type="button" className={`${styles.opt} ${styles.hl}`} onClick={onExpress}>
        <span className={styles.ico}>
          <Icon name="bolt" size={26} />
        </span>
        <span className={styles.txt}>
          <b>Turno express</b>
          <span>Corte al paso ahora mismo, sin datos obligatorios.</span>
          <small className={styles.pill}>
            <Icon name="bolt" size={14} />
            Rápido (1 clic)
          </small>
          <em>Ideal para clientes al paso</em>
        </span>
      </button>

      <button type="button" className={styles.opt} onClick={onSchedule}>
        <span className={styles.ico}>
          <Icon name="calendar" size={26} />
        </span>
        <span className={styles.txt}>
          <b>Agendar</b>
          <span>Turno programado con cliente, fecha y hora.</span>
          <small className={styles.pill}>Para turnos futuros o reservados</small>
        </span>
      </button>
    </div>
  )
}