// Las listas y los detalles del admin: filas que se abren, datos y la cabecera de cada uno.

import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Jugado } from '../../api/tipos'
import { filaClara, SUBTITULO, TITULO } from '../../ui/clases'
import { delDia, normalizar } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { Volver } from '../../ui/Volver'

export const Lista = ({ etiqueta, children }: { etiqueta: string; children: ReactNode }) =>
  <ul aria-label={etiqueta} className="flex flex-col gap-1">{children}</ul>

export function Fila({ a, titulo, detalle, lado, colorLado = 'text-outline', antes }: {
  a: string; titulo: string; detalle: string; lado?: string; colorLado?: string; antes?: ReactNode
}) {
  return (
    <li>
      <Link to={a} className={`flex items-center gap-4 min-h-18 px-4 py-3 transition-colors ${filaClara(false)}`}>
        {antes}
        <span className="flex-1 min-w-0">
          <span className="block font-headline-sm text-xl leading-[1.25] font-semibold text-on-surface">{titulo}</span>
          <span className="block pt-[3px] text-sm leading-[19px] text-on-surface-variant break-words">{detalle}</span>
        </span>
        {lado && <span className={`flex-none max-w-[110px] text-right text-sm leading-[18px] ${colorLado}`}>{lado}</span>}
        <Icono nombre="chevron_right" className="flex-none text-outline" />
      </Link>
    </li>
  )
}

/** La inicial de la tienda (sin "La" ni "El") en un arco, o su logo. */
export function Arco({ nombre, logo, grande = false }: { nombre: string; logo?: string | null; grande?: boolean }) {
  return (
    <span aria-hidden="true" className={`flex-none grid place-items-center rounded-t-full border-[1.5px] border-primary bg-[radial-gradient(80%_60%_at_50%_100%,#4a3813,#17130c)] font-headline-sm font-semibold leading-none text-primary-fixed ${grande ? 'w-14 h-[67px] md:w-18 md:h-[86px] text-3xl md:text-4xl' : 'w-10 h-12 text-xl'}`}>
      {logo ? <img src={logo} alt="" className="w-4/5 aspect-square object-contain" /> : nombre.replace(/^(La|El|Los|Las) /, '')[0]}
    </span>
  )
}

export function Cabecera({ volver, que, titulo, antes }: { volver: string; que: string; titulo: string; antes?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4">
      <Volver to={volver} />
      <div className="flex items-center gap-4.5">
        {antes}
        <div className="min-w-0 flex flex-col gap-1.5">
          <span className="text-[15px] leading-5 text-primary-fixed">{que}</span>
          <h1 className={TITULO}>{titulo}</h1>
        </div>
      </div>
    </header>
  )
}

/** Los datos en dos columnas; los que no están no salen. */
export function Datos({ datos }: { datos: [string, string | null | undefined][] }) {
  return (
    <dl>
      {datos.filter(([, valor]) => valor).map(([que, valor]) => (
        <div key={que} className="flex gap-4 py-[11px] border-t border-surface-container-highest text-[15px] leading-[21px]">
          <dt className="flex-none w-28 text-on-surface-variant">{que}</dt>
          <dd className="flex-1 min-w-0 [overflow-wrap:anywhere]">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Lo que jugó alguien; en rojo, los eventos de `choque`. */
export function LoJugado({ titulo, jugados, choque = [], vacio }: { titulo: string; jugados: Jugado[]; choque?: number[]; vacio: string }) {
  return (
    <section aria-label={titulo} className="min-w-0 flex flex-col gap-2.5">
      <h2 className={SUBTITULO}>{titulo}</h2>
      {!jugados.length && <p className="text-[15px] leading-[22px] text-on-surface-variant">{vacio}</p>}
      <ul>
        {jugados.map((j) => (
          <li key={j.eventoId} className={`flex items-center justify-between gap-4 py-2.5 border-t border-surface-container-highest text-[15px] leading-5 ${choque.includes(j.eventoId) ? 'text-error' : ''}`}>
            <span className="min-w-0">{j.evento}{j.dia && <span className="block text-[13px] leading-[18px] text-outline">{delDia(j.dia)}</span>}</span>
            <span className="flex-none font-semibold lining-nums">{j.puesto}.º</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Si alguno de esos textos tiene lo que se busca, sin importar tildes ni mayúsculas. */
// oxlint-disable-next-line react/only-export-components
export const coincide = (buscado: string, ...textos: (string | null)[]) =>
  textos.some((t) => t && normalizar(t).includes(normalizar(buscado.trim())))
