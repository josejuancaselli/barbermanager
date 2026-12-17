import { SUPPORT } from '../../lib/support'
import LegalPage from './LegalPage'

// PENDIENTE: redactar los términos y condiciones definitivos.
export default function TermsPage() {
  return (
    <LegalPage title="Términos y condiciones">
      <p>
        Estamos terminando de redactar los términos y condiciones de Barber Manager. Los vamos a
        publicar en esta página.
      </p>
      <p>
        Mientras tanto, si tenés alguna consulta, escribinos a{' '}
        <a href={`mailto:${SUPPORT.email}`}>{SUPPORT.email}</a>.
      </p>
    </LegalPage>
  )
}