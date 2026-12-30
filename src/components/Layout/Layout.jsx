import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useBusiness } from '../../context/BusinessContext'
import { LOGOS } from '../../lib/logos'
import Avatar from '../ui/Avatar'
import Footer from '../Footer/Footer'
import './Layout.css'

const ICONS = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  logo: 'M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8.1 8.1 20 20M8.1 15.9 20 4',
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  agenda: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 3v4M8 3v4M3 10h18',
  clients: 'M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.3c1.8.7 3 2.5 3 5.7',
  cash: 'M3 7a2 2 0 0 1 2-2h13v3M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-1z',
  stats: 'M5 20v-8M12 20V4M19 20v-5',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  support: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6M12 17h.01',
  logout: 'M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M16 8l4 4-4 4M20 12H9',
}

const ITEMS = [
  { to: '/', label: 'Inicio', icon: 'home' },
  { to: '/agenda', label: 'Agenda', icon: 'agenda' },
  { to: '/clientes', label: 'Clientes', icon: 'clients' },
  { to: '/servicios', label: 'Servicios', icon: 'logo' },
  { to: '/caja', label: 'Caja', icon: 'cash', ownerOnly: true },
  { to: '/estadisticas', label: 'Estadísticas', icon: 'stats', ownerOnly: true },
  { to: '/configuracion', label: 'Configuración', icon: 'settings', ownerOnly: true },
  { to: '/soporte', label: 'Soporte', icon: 'support' },
]

const Icon = ({ name }) => (
  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
)

export default function Layout() {
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const userRef = useRef(null)
  const { user, logout } = useAuth()
  const { role } = useBusiness()
  const navigate = useNavigate()
  const isOwner = role === 'owner'
  const items = ITEMS.filter((i) => isOwner || !i.ownerOnly)
  const userName = user.displayName || user.email

  useEffect(() => {
    if (!menu) return
    const onDown = (e) => !userRef.current?.contains(e.target) && setMenu(false)
    const onKey = (e) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  const goSettings = () => {
    setMenu(false)
    setOpen(false)
    navigate('/configuracion')
  }

  return (
    <div>
      <header className="mbar">
        <button className="hb" aria-label="Abrir menú" onClick={() => setOpen(true)}>
          <Icon name="menu" />
        </button>
        <img className="mbar-logo" src={LOGOS.white} alt="Barber Manager" />
      </header>

      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <aside className={`side ${open ? 'open' : ''}`} onMouseLeave={() => setMenu(false)}>
        <div className="brand">
          <img src={LOGOS.white} alt="Barber Manager" />
        </div>
        <nav>
          {items.map(({ to, label, icon }) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)}>
              <Icon name={icon} />
              <span className="lbl">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="user" ref={userRef}>
          {menu && (
            <div className="umenu" role="menu">
              {isOwner && (
                <button role="menuitem" onClick={goSettings}>
                  <Icon name="settings" />
                  Configuración
                </button>
              )}
              <button role="menuitem" onClick={logout}>
                <Icon name="logout" />
                Cerrar sesión
              </button>
            </div>
          )}
          <button
            className="ubtn"
            aria-haspopup="menu"
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
          >
            <Avatar name={userName} size={36} />
            <span className="lbl uname">{userName}</span>
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="page">
          <Outlet />
        </div>
        <Footer />
      </main>
    </div>
  )
}