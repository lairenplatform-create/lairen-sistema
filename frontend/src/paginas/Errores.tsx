import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { useTitulo } from '../layout/useTitulo'
import { Divisor } from '../ui/Divisor'
import { Icono } from '../ui/Icono'

function Aviso({ titulo, detalle }: { titulo: string; detalle: string }) {
  return (
    <section className="contenedor pt-5 pb-8 md:py-space-xl flex flex-col items-center text-center gap-space-md">
      <Icono nombre="shield" className="text-[40px] text-outline-variant" />
      <h1 className="font-headline-lg-mobile text-headline-lg-mobile text-on-surface">{titulo}</h1>
      <Divisor className="w-48" />
      <p className="font-body-md text-body-md text-on-surface-variant max-w-md">{detalle}</p>
      <Link
        to="/"
        className="mt-space-sm px-4 py-2 bg-primary-container hover:bg-inverse-primary text-on-primary font-label-md text-label-md uppercase tracking-wider transition-colors"
      >
        Volver al inicio
      </Link>
    </section>
  )
}

export function NoEncontrada() {
  useTitulo('Página no encontrada')
  return <Aviso titulo="Página no encontrada" detalle="Esta página no existe o se movió." />
}

/** Error de render en una ruta (por ejemplo, un bug): no deja la pantalla en blanco. */
export function ErrorDeRuta() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NoEncontrada />
  console.error(error)
  return <Aviso titulo="Algo salió mal" detalle="Ocurrió un error inesperado al mostrar esta pantalla. Probá recargar." />
}
