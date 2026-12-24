// Términos y condiciones, y política de privacidad. Si cambia qué datos se guardan o con quién se comparten,
// hay que cambiarlo también acá.

import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useTitulo } from '../layout/useTitulo'

const RESPONSABLE = 'Mateo Marta'
const CONTACTO = 'lairenplatform@gmail.com'
const ACTUALIZADO = '24 de diciembre de 2026'
const ENLACE = 'text-primary underline hover:text-primary-fixed'

function Legal({ titulo, children }: { titulo: string; children: ReactNode }) {
  useTitulo(titulo)
  return (
    <article className="contenedor pt-5 pb-10 md:py-space-xl">
      <div className="max-w-[68ch] flex flex-col gap-4 text-base leading-relaxed text-on-surface-variant [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2 [&_strong]:text-on-surface">
        <h1 className="font-headline-lg text-[34px] lg:text-[40px] leading-[1.1] font-semibold text-on-surface">{titulo}</h1>
        <p className="text-sm text-outline">Última actualización: {ACTUALIZADO}</p>
        {children}
      </div>
    </article>
  )
}

const Titulo = ({ children }: { children: ReactNode }) => <h2 className="pt-4 font-headline-md text-2xl font-semibold text-on-surface">{children}</h2>
const Contacto = () => CONTACTO.includes('@') ? <a href={`mailto:${CONTACTO}`} className={ENLACE}>{CONTACTO}</a> : <strong>{CONTACTO}</strong>

export function Privacidad() {
  return (
    <Legal titulo="Política de privacidad">
      <p>El responsable de tus datos es <strong>{RESPONSABLE}</strong>. Por cualquier consulta, escribí a <Contacto />.</p>

      <Titulo>Qué datos guardamos</Titulo>
      <ul>
        <li><strong>Tu cuenta:</strong> nombre y apellido, usuario, email y contraseña. La contraseña se guarda cifrada de una forma que no nos deja leerla.</li>
        <li><strong>Lo que elijas agregar:</strong> provincia o departamento, tienda de siempre, tiendas que seguís y foto.</li>
        <li><strong>Lo que jugás:</strong> inscripciones, listas de mazo, partidas, resultados, posiciones, premios, pases y sanciones con su motivo.</li>
        <li><strong>Si entrás con Google:</strong> tu nombre, tu email y un número que identifica esa cuenta. No recibimos tu contraseña de Google.</li>
        <li><strong>Si registrás una tienda:</strong> nombre, dirección, WhatsApp, Instagram, web y logo.</li>
        <li><strong>Datos técnicos:</strong> usamos tu dirección IP para frenar abusos, y la anotamos si alguien falla al entrar. Los servicios que alojan el sitio también pueden registrarla.</li>
      </ul>
      <p>No pedimos documento, teléfono de jugadores, ubicación exacta ni datos de pago. Los datos marcados como obligatorios al crear la cuenta hacen falta para usarla; si no los das, podés mirar el sitio sin registrarte.</p>
      <p>Si una tienda o un juez te suma a un evento con tu email, se crea una cuenta sin terminar y te llega un mail para completarla. Si no querés tenerla, escribinos y la borramos.</p>

      <Titulo>Para qué los usamos</Titulo>
      <ul>
        <li>Para organizar torneos y ligas, armar las mesas, y calcular posiciones y clasificados.</li>
        <li>Para mandarte mails sobre tu cuenta y tus eventos. No mandamos publicidad.</li>
        <li>Para cuidar el sitio de abusos y resolver reclamos.</li>
      </ul>
      <p>No vendemos tus datos.</p>

      <Titulo>Quién los ve</Titulo>
      <ul>
        <li><strong>Cualquiera, aunque no tenga cuenta:</strong> tu nombre, tu foto, en qué eventos estás anotado y tu puesto en las tablas. También tus resultados, tus rivales, tu provincia y tu tienda, salvo que los ocultes en <Link to="/cuenta/privacidad" className={ENLACE}>Privacidad</Link>.</li>
        <li><strong>Tu lista de mazo:</strong> los jueces y la organización del evento y, si el evento lo permite, tu rival antes de jugar. Los subtipos del mazo son públicos cuando termina el evento.</li>
        <li><strong>Las tiendas y los jueces:</strong> lo necesario para llevar sus eventos, incluidas las sanciones de ese evento. El dueño de una tienda ve el email de su equipo. Quien ya tiene tu email puede ver cuál es tu usuario para sumarte.</li>
        <li><strong>Los administradores:</strong> los datos de tu cuenta, menos la contraseña.</li>
      </ul>

      <Titulo>Con qué servicios trabajamos</Titulo>
      <p>Usamos Vercel y Render para alojar el sitio, Supabase para la base de datos, Resend para los mails, y Google para el acceso con Google y las tipografías. Pueden guardar o procesar datos fuera de tu país. Al crear tu cuenta aceptás esa transferencia, que hace falta para que el sitio funcione.</p>

      <Titulo>Qué queda en tu navegador</Titulo>
      <p>Guardamos tu sesión, que dura hasta 30 días, y en qué modo estás usando el sitio. No usamos cookies de publicidad ni de seguimiento. Si entrás con Google, Google puede usar las suyas.</p>

      <Titulo>Cuánto tiempo los guardamos</Titulo>
      <p>Mientras tengas la cuenta. Si la borrás, se eliminan tu nombre, email, usuario, provincia, foto y el acceso con Google. Tus partidas quedan como «Jugador borrado», porque también son el resultado de tus rivales. Puede quedar una copia de respaldo por un tiempo limitado.</p>

      <Titulo>Tus derechos</Titulo>
      <p>Podés ver y corregir tus datos en <Link to="/cuenta/datos" className={ENLACE}>Mis datos</Link>, y borrar tu cuenta en <Link to="/cuenta/privacidad" className={ENLACE}>Privacidad</Link>. También podés pedirlo a <Contacto />. Respondemos los pedidos de acceso en 10 días corridos, y los de corrección o borrado en 5 días hábiles.</p>
      <p>El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a los mismos en forma gratuita a intervalos no inferiores a seis meses, salvo que se acredite un interés legítimo al efecto, conforme lo establecido en el artículo 14, inciso 3 de la Ley 25.326.</p>
      <p>La Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326, recibe las denuncias y los reclamos por incumplimiento de las normas sobre protección de datos personales. Si vivís en Uruguay, el órgano de control es la Unidad Reguladora y de Control de Datos Personales.</p>

      <Titulo>Menores de edad</Titulo>
      <p>Para crear una cuenta hay que tener 13 años o más. Si tenés menos de 18, necesitás el permiso de tu madre, padre o tutor. Un adulto responsable puede pedirnos que borremos la cuenta de un menor.</p>

      <Titulo>Cambios</Titulo>
      <p>Si cambiamos algo importante de esta política, lo avisamos en el sitio o por mail antes de aplicarlo.</p>
    </Legal>
  )
}

export function Terminos() {
  return (
    <Legal titulo="Términos y condiciones">
      <p>Este sitio lo administra <strong>{RESPONSABLE}</strong>. Al crear una cuenta aceptás estos términos y la <Link to="/privacidad" className={ENLACE}>Política de privacidad</Link>.</p>

      <Titulo>Qué es este sitio</Titulo>
      <p>Sirve para organizar y seguir torneos y ligas de Lairen. Usarlo es gratis. Las inscripciones pagas, si las hay, las cobra y las maneja cada tienda: por acá no pasa ningún pago.</p>

      <Titulo>Tu cuenta</Titulo>
      <ul>
        <li>Es personal: una por persona, con tu nombre real y un email que sea tuyo.</li>
        <li>Tenés que tener 13 años o más. Si tenés menos de 18, necesitás el permiso de tu madre, padre o tutor.</li>
        <li>Cuidá tu contraseña. Si creés que alguien entró a tu cuenta, cambiala y avisanos.</li>
        <li>Podés borrarla cuando quieras, salvo en medio de un evento que estés jugando.</li>
      </ul>

      <Titulo>Los torneos</Titulo>
      <ul>
        <li>Cada evento lo organiza la tienda o la organización que figura en su página. Es responsable del lugar, los horarios, los cobros y los premios.</li>
        <li>Cargá solo resultados verdaderos. El primer resultado que se carga es el que vale, y el juez puede corregirlo.</li>
        <li>Durante el evento decide el juez, que también puede sancionar. Las sanciones quedan registradas con su motivo.</li>
        <li>Las posiciones y los pases pueden corregirse si hubo un error.</li>
      </ul>

      <Titulo>Qué no se puede hacer</Titulo>
      <ul>
        <li>Hacerse pasar por otra persona o por una tienda.</li>
        <li>Arreglar partidas o cargar resultados falsos.</li>
        <li>Subir fotos, nombres o textos ofensivos, ilegales o que no sean tuyos.</li>
        <li>Intentar entrar a cuentas ajenas, atacar el sitio o copiar en masa los datos de los jugadores.</li>
      </ul>
      <p>Si alguien no cumple, podemos corregir o borrar lo que cargó, y suspender su cuenta. Si te pasa y no estás de acuerdo, escribí a <Contacto /> y lo revisamos.</p>

      <Titulo>Las tiendas</Titulo>
      <p>Quien registra una tienda declara que puede representarla y que los datos son verdaderos. Los datos de jugadores que vea la tienda son solo para organizar sus eventos: no puede usarlos para publicidad ni pasárselos a otros.</p>

      <Titulo>Lo que subís</Titulo>
      <p>Tus fotos, logos y listas siguen siendo tuyos. Nos das permiso para mostrarlos en el sitio mientras los tengas cargados.</p>

      <Titulo>Hasta dónde respondemos</Titulo>
      <p>Hacemos lo posible para que el sitio funcione siempre, pero puede tener errores o dejar de andar por momentos. No respondemos por lo que organiza o cobra cada tienda. Nada de esto limita los derechos que te da la ley como consumidor.</p>

      <Titulo>Cambios y ley aplicable</Titulo>
      <p>Si cambiamos algo importante, lo avisamos en el sitio o por mail antes de aplicarlo. Estos términos se rigen por las leyes de la República Argentina, sin quitarte los derechos que te da la ley del lugar donde vivís.</p>
      <p>Consultas: <Contacto />.</p>
    </Legal>
  )
}
