import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { LOGOS } from '../../lib/logos'
import styles from './AuthPage.module.css'

const MSG = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/email-already-in-use': 'Ese correo ya está registrado.',
  'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
  'auth/invalid-email': 'El correo no es válido.',
  'auth/too-many-requests': 'Demasiados intentos. Probá más tarde.',
  'auth/missing-email': 'Escribí tu correo.',
  'auth/popup-closed-by-user': '',
}

export default function AuthPage() {
  const { user, login, loginGoogle, register, resendVerification, resetPassword, refresh, logout } = useAuth()
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const run = (fn) => async (e) => {
    e?.preventDefault()
    setError('')
    setInfo('')
    try {
      await fn()
    } catch (err) {
      setError(MSG[err.code] ?? 'Ocurrió un error. Intentá de nuevo.')
    }
  }

  const msgs = (
    <>
      {error && <p className={styles.error}>{error}</p>}
      {info && <p className={styles.info}>{info}</p>}
    </>
  )

  if (user && !user.emailVerified) {
    return (
      <div className={styles.wrap}>
        <div className={styles.card}>
          <img className={styles.logo} src={LOGOS.dark} alt="Barber Manager" />
          <h1>Verificá tu correo</h1>
          <p className={styles.info}>
            Te enviamos un link a <b>{user.email}</b>. Abrilo y después tocá el botón. Si no lo ves, revisá la carpeta de spam.
          </p>
          <button
            className={`${styles.btn} ${styles.primary}`}
            onClick={run(async () => {
              await refresh()
              setInfo('Todavía no figura como verificado.')
            })}
          >
            Ya verifiqué
          </button>
          <button
            className={styles.btn}
            onClick={run(async () => {
              await resendVerification()
              setInfo('Correo reenviado.')
            })}
          >
            Reenviar correo
          </button>
          <button className={styles.link} onClick={logout}>
            Usar otra cuenta
          </button>
          {msgs}
        </div>
      </div>
    )
  }

  const isLogin = mode === 'login'

  // Sin sesión: manda el mail para elegir una contraseña nueva al correo escrito
  const forgot = run(async () => {
    const email = form.email.trim()
    if (!email) {
      setError('Escribí tu correo arriba y volvé a tocar el botón.')
      return
    }
    try {
      await resetPassword(email)
    } catch (err) {
      // No se revela si el correo está registrado
      if (err.code !== 'auth/user-not-found') throw err
    }
    setInfo('Si el correo está registrado, te enviamos un mail para elegir una contraseña nueva. Revisá también la carpeta de spam.')
  })

  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <img className={styles.logo} src={LOGOS.dark} alt="Barber Manager" />
        <h1>{isLogin ? 'Ingresar' : 'Crear cuenta'}</h1>
        <form
          className={styles.form}
          onSubmit={run(() =>
            isLogin
              ? login(form.email, form.password)
              : register(form.name, form.email, form.password)
          )}
        >
          {!isLogin && (
            <input className={styles.input} aria-label="Nombre" placeholder="Nombre" value={form.name} onChange={set('name')} required />
          )}
          <input className={styles.input} type="email" aria-label="Correo" placeholder="Correo" value={form.email} onChange={set('email')} required />
          <input className={styles.input} type="password" aria-label="Contraseña" placeholder="Contraseña" value={form.password} onChange={set('password')} minLength={6} required />
          <button className={`${styles.btn} ${styles.primary}`}>{isLogin ? 'Ingresar' : 'Crear cuenta'}</button>
        </form>
        <button className={styles.btn} onClick={run(loginGoogle)}>
          Continuar con Google
        </button>
        {msgs}
        {isLogin && (
          <button type="button" className={styles.link} onClick={forgot}>
            ¿Olvidaste tu contraseña?
          </button>
        )}
        <button className={styles.link} onClick={() => setMode(isLogin ? 'register' : 'login')}>
          {isLogin ? '¿No tenés cuenta? Registrate' : '¿Ya tenés cuenta? Ingresá'}
        </button>
      </div>
    </div>
  )
}