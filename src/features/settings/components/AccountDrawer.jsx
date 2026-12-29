import { useEffect, useState } from 'react'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { useAuth } from '../../../context/AuthContext'
import { useBusiness } from '../../../context/BusinessContext'
import { APP_VERSION } from '../../../lib/app'
import { deleteBusinessData } from '../api'
import styles from './AccountDrawer.module.css'

const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

// PLACEHOLDER: todo lo marcado con SOON está dibujado pero todavía no tiene función ni datos reales
// (foto, plan y facturación, 2FA, sesiones activas y cierre de sesión en todos los dispositivos
// necesitan Blaze, Cloud Functions o un sistema de cobro).
const SOON = { title: 'Próximamente' }

const CONFIRM_WORD = 'ELIMINAR'

// Panel lateral "Mi cuenta" (se abre desde "Ver cuenta" en Configuración).
export default function AccountDrawer({ onClose }) {
  const { user, logout, updateName, resetPassword, reauthenticate, deleteAccount } = useAuth()
  const { business } = useBusiness()
  const userName = user.displayName || user.email
  const hasPassword = user.providerData.some((p) => p.providerId === 'password')

  const [name, setName] = useState(null) // null: no se está editando
  const [savingName, setSavingName] = useState(false)
  const [nameError, setNameError] = useState('')
  const [resetMsg, setResetMsg] = useState('')
  const [removing, setRemoving] = useState(false) // panel de eliminar cuenta abierto
  const [word, setWord] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [removeError, setRemoveError] = useState('')

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  const saveName = async (e) => {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    setSavingName(true)
    setNameError('')
    try {
      if (clean !== user.displayName) await updateName(clean)
      setName(null)
    } catch {
      setNameError('No se pudo guardar el nombre. Intentá de nuevo.')
    } finally {
      setSavingName(false)
    }
  }

  const sendReset = async () => {
    setResetMsg('')
    try {
      await resetPassword()
      setResetMsg(`Te enviamos un mail a ${user.email} para elegir una contraseña nueva.`)
    } catch {
      setResetMsg('No se pudo enviar el mail. Intentá de nuevo en unos minutos.')
    }
  }

  const canRemove = word === CONFIRM_WORD && (!hasPassword || password.length > 0) && !busy

  const remove = async (e) => {
    e.preventDefault()
    if (!canRemove) return
    setBusy(true)
    setRemoveError('')
    try {
      await reauthenticate(password)
    } catch {
      setBusy(false)
      setRemoveError(hasPassword ? 'La contraseña no es correcta.' : 'No se pudo confirmar tu identidad con Google.')
      return
    }
    try {
      await deleteBusinessData(business.id, user.uid)
      await deleteAccount()
    } catch {
      setBusy(false)
      setRemoveError('No se pudo eliminar todo. Intentá de nuevo: lo que ya se borró no se recupera.')
    }
  }

  return (
    <div
      className={styles.overlay}
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label="Mi cuenta">
        <header className={styles.head}>
          <button type="button" className={styles.close} onClick={onClose} disabled={busy} aria-label="Cerrar">
            <Icon name="close" size={20} />
          </button>
          <div>
            <div className={styles.titleRow}>
              <h2>Mi cuenta</h2>
              <span className={styles.badge}>Administrador</span>
            </div>
            <p>Gestioná tus datos personales, plan y seguridad</p>
          </div>
        </header>

        <div className={styles.body}>
          <section className={styles.profile}>
            <div className={styles.avatarWrap}>
              <span className={styles.avatar}>{initials(userName)}</span>
              <button type="button" className={styles.avatarEdit} {...SOON} aria-label="Cambiar foto">
                <Icon name="pencil" size={13} />
              </button>
            </div>
            <div className={styles.who}>
              {name === null ? (
                <>
                  <strong>{userName}</strong>
                  <div className={styles.mail}>
                    <span>{user.email}</span>
                    {user.emailVerified && (
                      <span className={styles.verified}>
                        <Icon name="check" size={13} /> Verificado
                      </span>
                    )}
                  </div>
                  <span className={styles.muted}>Propietario / Administrador</span>
                  <Button
                    className={styles.editBtn}
                    onClick={() => {
                      setNameError('')
                      setName(user.displayName ?? '')
                    }}
                  >
                    <Icon name="pencil" size={15} /> Editar datos personales
                  </Button>
                </>
              ) : (
                <form className={styles.nameForm} onSubmit={saveName}>
                  <label className={styles.field}>
                    Nombre
                    <input
                      className={styles.input}
                      value={name}
                      maxLength={60}
                      autoFocus
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  {nameError && <p className={styles.error}>{nameError}</p>}
                  <div className={styles.formBtns}>
                    <Button type="button" disabled={savingName} onClick={() => setName(null)}>
                      Cancelar
                    </Button>
                    <Button primary type="submit" disabled={savingName || !name.trim()}>
                      Guardar
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </section>

          <section className={styles.section}>
            <h3 className={styles.label}>
              <Icon name="card" size={15} /> Plan y facturación
            </h3>
            <div className={styles.plan}>
              <div className={styles.planTop}>
                <strong>Prueba</strong>
                <span className={styles.ok}>Activo</span>
                <span className={styles.ok}>
                  <i /> Renovación automática
                </span>
              </div>
              <div className={styles.planMid}>
                <b>$ 14.500 / mes</b>
                <span>Próximo cobro: 15 Ene, 2027</span>
              </div>
              <p className={styles.card}>Visa terminada en 4321</p>
              <div className={styles.meter}>
                <i style={{ width: '40%' }} />
              </div>
              <p className={styles.usage}>Barberías: 1/1 • Barberos: 2/5 incluidos</p>
              <div className={styles.planBtns}>
                <Button {...SOON}>Cambiar plan</Button>
                <Button {...SOON}>Ver facturas</Button>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h3 className={styles.label}>
              <Icon name="shield" size={15} /> Seguridad
            </h3>
            {hasPassword ? (
              <button type="button" className={styles.item} onClick={sendReset}>
                <Icon name="lock" size={18} />
                <span>
                  Cambiar contraseña
                  <small>Te enviamos un mail para elegir una nueva</small>
                </span>
                <Icon name="chevronRight" size={18} />
              </button>
            ) : (
              <div className={styles.item}>
                <Icon name="lock" size={18} />
                <span>
                  Contraseña
                  <small>Tu cuenta entra con Google: se administra desde Google</small>
                </span>
              </div>
            )}
            {resetMsg && (
              <p className={styles.note} role="status">
                {resetMsg}
              </p>
            )}
            <button type="button" className={styles.item} {...SOON}>
              <Icon name="phoneMobile" size={18} />
              <span>Autenticación en dos pasos (2FA)</span>
              <em>Desactivado</em>
            </button>
            <button type="button" className={styles.item} {...SOON}>
              <Icon name="laptop" size={18} />
              <span>
                Sesiones activas
                <small>Este navegador</small>
              </span>
            </button>
          </section>

          <section className={styles.section}>
            <h3 className={`${styles.label} ${styles.dangerLabel}`}>Zona de peligro</h3>
            <Button className={styles.wide} {...SOON}>
              Cerrar sesión en todos los dispositivos
            </Button>
            {!removing ? (
              <button type="button" className={styles.dangerLink} onClick={() => setRemoving(true)}>
                Eliminar cuenta
              </button>
            ) : (
              <form className={styles.danger} onSubmit={remove}>
                <p>
                  Se eliminan <b>{business.name}</b> con todos sus turnos, clientes, caja, servicios y barberos, y tu
                  usuario. No se puede deshacer.
                </p>
                <label className={styles.field}>
                  Escribí {CONFIRM_WORD} para confirmar
                  <input
                    className={styles.input}
                    value={word}
                    autoComplete="off"
                    disabled={busy}
                    onChange={(e) => setWord(e.target.value)}
                  />
                </label>
                {hasPassword && (
                  <label className={styles.field}>
                    Tu contraseña
                    <input
                      className={styles.input}
                      type="password"
                      value={password}
                      autoComplete="current-password"
                      disabled={busy}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                )}
                {removeError && <p className={styles.error}>{removeError}</p>}
                <div className={styles.formBtns}>
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setRemoving(false)
                      setWord('')
                      setPassword('')
                      setRemoveError('')
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button danger type="submit" disabled={!canRemove}>
                    {busy ? 'Eliminando…' : 'Eliminar todo'}
                  </Button>
                </div>
              </form>
            )}
          </section>
        </div>

        <footer className={styles.foot}>
          <Button danger onClick={logout} disabled={busy}>
            <Icon name="logout" size={18} /> Cerrar sesión
          </Button>
          <span>v{APP_VERSION} · Barber Manager</span>
        </footer>
      </aside>
    </div>
  )
}