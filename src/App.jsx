import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { BusinessProvider, useBusiness } from './context/BusinessContext'
import Loader from './components/ui/Loader'
import useAppUpdate from './lib/useAppUpdate'
import { ClientsProvider } from './features/clients/ClientsContext'
import Layout from './components/Layout/Layout'
import AuthPage from './features/auth/AuthPage'
import OnboardingPage from './features/business/OnboardingPage'
import RevokedPage from './features/business/RevokedPage'
import DashboardPage from './features/dashboard/DashboardPage'
import AgendaPage from './features/agenda/AgendaPage'
import ClientsPage from './features/clients/ClientsPage'
import ServicesPage from './features/services/ServicesPage'
import CashPage from './features/cash/CashPage'
import StatsPage from './features/stats/StatsPage'
import SettingsPage from './features/settings/SettingsPage'
import SupportPage from './features/support/SupportPage'
import PrivacyPage from './features/legal/PrivacyPage'
import TermsPage from './features/legal/TermsPage'

function Main() {
  const { business, role, revoked, loading } = useBusiness()

  if (loading) return <Loader />
  if (revoked) return <RevokedPage />
  if (!business) return <OnboardingPage />

  return (
    <ClientsProvider key={business.id}>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="agenda" element={<AgendaPage />} />
          <Route path="clientes" element={<ClientsPage />} />
          <Route path="servicios" element={<ServicesPage />} />
          {role === 'owner' && (
            <>
              <Route path="caja" element={<CashPage />} />
              <Route path="estadisticas" element={<StatsPage />} />
              <Route path="configuracion" element={<SettingsPage />} />
            </>
          )}
          <Route path="soporte" element={<SupportPage />} />
          <Route path="terminos" element={<TermsPage />} />
          <Route path="privacidad" element={<PrivacyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </ClientsProvider>
  )
}

function Routing() {
  const { user, loading } = useAuth()

  if (loading) return <Loader />
  if (!user || !user.emailVerified) return <AuthPage />

  return (
    <BusinessProvider>
      <Main />
    </BusinessProvider>
  )
}

export default function App() {
  useAppUpdate()
  return (
    <AuthProvider>
      <Routing />
    </AuthProvider>
  )
}