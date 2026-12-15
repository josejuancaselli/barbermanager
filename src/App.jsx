import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { BusinessProvider, useBusiness } from './context/BusinessContext'
import Layout from './components/Layout/Layout'
import AuthPage from './features/auth/AuthPage'
import OnboardingPage from './features/business/OnboardingPage'
import DashboardPage from './features/dashboard/DashboardPage'
import AgendaPage from './features/agenda/AgendaPage'
import ClientsPage from './features/clients/ClientsPage'
import ServicesPage from './features/services/ServicesPage'
import CashPage from './features/cash/CashPage'
import StatsPage from './features/stats/StatsPage'
import SettingsPage from './features/settings/SettingsPage'

function Main() {
  const { business, loading } = useBusiness()

  if (loading) return null
  if (!business) return <OnboardingPage />

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="agenda" element={<AgendaPage />} />
          <Route path="clientes" element={<ClientsPage />} />
          <Route path="servicios" element={<ServicesPage />} />
          <Route path="caja" element={<CashPage />} />
          <Route path="estadisticas" element={<StatsPage />} />
          <Route path="configuracion" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

function Routing() {
  const { user, loading } = useAuth()

  if (loading) return null
  if (!user || !user.emailVerified) return <AuthPage />

  return (
    <BusinessProvider>
      <Main />
    </BusinessProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Routing />
    </AuthProvider>
  )
}