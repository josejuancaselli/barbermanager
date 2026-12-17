import { SUPPORT } from '../../lib/support'
import LegalPage from './LegalPage'

// PENDIENTE: texto provisional. Revisarlo y reemplazarlo por la política definitiva (idealmente con un abogado).
export default function PrivacyPage() {
  return (
    <LegalPage title="Política de privacidad" updated="16 de diciembre de 2026">
      <p>
        En Barber Manager cuidamos tus datos. Esta política explica qué información recopilamos, para
        qué la usamos y qué derechos tenés sobre ella, de acuerdo con la Ley 25.326 de Protección de
        los Datos Personales de la República Argentina.
      </p>

      <h2>1. Quiénes somos</h2>
      <p>
        Barber Manager es una aplicación web de gestión para barberías. Para cualquier consulta sobre
        esta política podés escribirnos a <a href={`mailto:${SUPPORT.email}`}>{SUPPORT.email}</a>.
      </p>

      <h2>2. Qué datos recopilamos</h2>
      <ul>
        <li>
          <strong>Datos de tu cuenta:</strong> nombre, correo electrónico y los datos que genera el
          inicio de sesión (con correo y contraseña o con Google).
        </li>
        <li>
          <strong>Datos de tu negocio:</strong> nombre de la barbería, horario laboral, barberos,
          servicios y precios.
        </li>
        <li>
          <strong>Datos que cargás sobre tus clientes:</strong> nombre, teléfono, fecha de
          nacimiento, observaciones, turnos e importes cobrados.
        </li>
        <li>
          <strong>Datos técnicos:</strong> información básica del dispositivo y del navegador
          necesaria para que la aplicación funcione y sea segura.
        </li>
      </ul>

      <h2>3. Para qué usamos los datos</h2>
      <ul>
        <li>Crear y mantener tu cuenta y permitirte usar la aplicación.</li>
        <li>Mostrarte tu agenda, tus clientes, tus servicios y tu caja.</li>
        <li>Brindarte soporte y contactarte por temas del servicio.</li>
        <li>Mejorar el funcionamiento y la seguridad de la aplicación.</li>
      </ul>
      <p>No vendemos tus datos ni los de tus clientes a terceros.</p>

      <h2>4. Datos de tus clientes</h2>
      <p>
        Los datos de tus clientes los cargás vos. Vos sos quien decide qué datos guardar y quien debe
        contar con su consentimiento para hacerlo. Barber Manager los almacena únicamente para
        brindarte el servicio y no los usa para otros fines.
      </p>

      <h2>5. Proveedores y almacenamiento</h2>
      <p>
        Usamos servicios de Google Firebase (autenticación, base de datos y alojamiento) para operar la
        aplicación. Estos servicios pueden almacenar la información en servidores ubicados fuera de la
        Argentina, con medidas de seguridad adecuadas.
      </p>

      <h2>6. Cuánto tiempo guardamos los datos</h2>
      <p>
        Conservamos los datos mientras tu cuenta esté activa. Si querés eliminar tu cuenta y tus datos,
        escribinos y lo gestionamos.
      </p>

      <h2>7. Seguridad</h2>
      <p>
        Aplicamos medidas técnicas para proteger la información: conexión cifrada, inicio de sesión
        verificado por correo y reglas de acceso para que cada negocio solo vea sus propios datos.
        Ningún sistema es completamente infalible, pero trabajamos para reducir los riesgos.
      </p>

      <h2>8. Tus derechos</h2>
      <p>
        Podés acceder a tus datos, rectificarlos, actualizarlos o solicitar su supresión escribiendo a{' '}
        <a href={`mailto:${SUPPORT.email}`}>{SUPPORT.email}</a>. El titular de los datos personales
        tiene la facultad de ejercer el derecho de acceso a los mismos en forma gratuita a intervalos
        no inferiores a seis meses, salvo que se acredite un interés legítimo (art. 14, inc. 3 de la
        Ley 25.326). La Agencia de Acceso a la Información Pública, en su carácter de órgano de control
        de la Ley 25.326, tiene la atribución de atender las denuncias y reclamos que se interpongan en
        relación con el incumplimiento de las normas sobre protección de datos personales.
      </p>

      <h2>9. Almacenamiento en el navegador</h2>
      <p>
        La aplicación puede guardar información mínima en tu navegador (por ejemplo, para mantener tu
        sesión iniciada). No usamos cookies con fines publicitarios.
      </p>

      <h2>10. Menores de edad</h2>
      <p>El servicio está dirigido a personas mayores de edad que gestionan un negocio.</p>

      <h2>11. Cambios en esta política</h2>
      <p>
        Podemos actualizar esta política. Cuando haya cambios importantes, lo vamos a informar y vamos
        a actualizar la fecha de esta página.
      </p>
    </LegalPage>
  )
}