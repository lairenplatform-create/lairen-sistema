// Heráldica de cada tienda (design/DESIGN.md → Store Heraldry Tokens) y su logo. Se elige por la regla,
// que es fija, y no por el nombre ni el id.
// Las clases van escritas completas para que Tailwind las detecte.

import { API_URL } from '../api/cliente'
import type { Regla } from '../api/tipos'

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
export const PROVINCIAS = ['CABA', 'Buenos Aires', 'Córdoba', 'Santa Fe', 'Mendoza', 'Otra provincia', 'Uruguay']

/** Dónde juega una persona. */
export const PROVINCIAS_ARGENTINA = ['Buenos Aires', 'CABA', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa',
  'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán']
export const DEPARTAMENTOS_URUGUAY = ['Artigas', 'Canelones', 'Cerro Largo', 'Colonia', 'Durazno', 'Flores', 'Florida', 'Lavalleja', 'Maldonado', 'Montevideo', 'Paysandú',
  'Río Negro (Uruguay)', 'Rivera', 'Rocha', 'Salto', 'San José', 'Soriano', 'Tacuarembó', 'Treinta y Tres']

/** "Almagro, CABA". */
export const lugarDe = (t: { ciudad: string | null; provincia: string | null } | undefined) =>
  [t?.ciudad, t?.provincia].filter(Boolean).join(', ')

/** "Av. Cabildo 3652, CABA" (la calle sola: hay direcciones cargadas con el código postal); sin dirección, "Almagro, CABA". */
export const dondeQueda = (t: { direccion: string | null; ciudad: string | null; provincia: string | null }) =>
  (t.direccion ? [t.direccion.split(',')[0], t.provincia].filter(Boolean).join(', ') : lugarDe(t))

/** wa.me necesita el código del país (sin él se toma el de la tienda) y, en los celulares de Argentina, un 9 después del 54. */
export function linkWhatsapp(whatsapp: string, provincia: string | null) {
  const numero = whatsapp.replace(/\D/g, '').replace(/^54(?!9)/, '549')
  return `https://wa.me/${/^(54|598)/.test(numero) ? numero : (provincia === 'Uruguay' ? '598' : '549') + numero.replace(/^0/, '')}`
}

/** Las que cargó, cada una con su link: [["Instagram", "https://…"], …]. */
export const redesDe = (t: { instagram: string | null; whatsapp: string | null; web: string | null; provincia: string | null }) => [
  t.instagram && ['Instagram', `https://instagram.com/${t.instagram}`],
  t.whatsapp && ['WhatsApp', linkWhatsapp(t.whatsapp, t.provincia)],
  t.web && ['Página web', t.web],
].filter((r): r is string[] => !!r)

/** "Juega los martes y sábados". */
export function cuandoJuega(diaJuego: string | null) {
  if (!diaJuego) return null
  const dias = diaJuego.toLowerCase().split(/, ?/).map((d) => (d.endsWith('s') ? d : `${d}s`))
  return `Juega los ${dias.join(', ').replace(/, ([^,]+)$/, ' y $1')}`
}

/** La dirección del logo que subió el admin (cambia con cada logo nuevo), o null si no tiene. */
export const urlLogo = (t: { id: number; logo: number | null }) =>
  t.logo ? `${API_URL}/api/tiendas/${t.id}/logo?v=${t.logo}` : null

export interface Heraldica {
  /** Logo en public/tiendas (null si no tiene). */
  logo: string | null
  punto: string
  borde: string
  texto: string
  bordeIzquierdo: string
  barra: string
  /** Pestaña seleccionada con el color de la tienda. */
  pestanaActiva: string
  /** Fondo suave para resaltar (columna de puntos, filas destacadas). */
  fondoSuave: string
  /** Degradé de la tarjeta principal de la tienda. */
  degrade: string
  /** Resplandor detrás del logo. */
  resplandor: string
}

const HERALDICA: Record<Regla, Heraldica> = {
  DEALERS: {
    logo: '/tiendas/dealers.png',
    punto: 'bg-dealers',
    borde: 'border-dealers',
    texto: 'text-dealers-claro',
    bordeIzquierdo: 'hover:border-l-dealers',
    barra: 'bg-dealers',
    pestanaActiva: 'bg-dealers text-white shadow-[0_0_12px_rgba(2,132,199,0.45)]',
    fondoSuave: 'bg-dealers/10',
    degrade: 'from-dealers-oscuro/60 via-surface-container-low to-surface-container-low',
    resplandor: 'bg-dealers/25',
  },
  ANTIGUA: {
    logo: '/tiendas/antigua.png',
    punto: 'bg-antigua',
    borde: 'border-antigua',
    texto: 'text-antigua-claro',
    bordeIzquierdo: 'hover:border-l-antigua',
    barra: 'bg-antigua',
    pestanaActiva: 'bg-antigua text-white shadow-[0_0_12px_rgba(22,163,74,0.45)]',
    fondoSuave: 'bg-antigua/10',
    degrade: 'from-antigua-oscuro/60 via-surface-container-low to-surface-container-low',
    resplandor: 'bg-antigua/25',
  },
  CITADEL: {
    logo: '/tiendas/citadel.png',
    punto: 'bg-citadel',
    borde: 'border-citadel',
    texto: 'text-citadel-claro',
    bordeIzquierdo: 'hover:border-l-citadel',
    barra: 'bg-citadel',
    pestanaActiva: 'bg-citadel text-white shadow-[0_0_12px_rgba(147,51,234,0.45)]',
    fondoSuave: 'bg-citadel/10',
    degrade: 'from-citadel-oscuro/60 via-surface-container-low to-surface-container-low',
    resplandor: 'bg-citadel/25',
  },
}

const NEUTRA: Heraldica = {
  logo: null,
  punto: 'bg-outline',
  borde: 'border-outline-variant',
  texto: 'text-on-surface-variant',
  bordeIzquierdo: 'hover:border-l-outline',
  barra: 'bg-outline',
  pestanaActiva: 'bg-primary-container text-on-primary shadow-[0_0_12px_rgba(252,192,96,0.35)]',
  fondoSuave: 'bg-surface-container',
  degrade: 'from-surface-container via-surface-container-low to-surface-container-low',
  resplandor: 'bg-primary-container/15',
}

export function heraldica(regla: Regla | null | undefined): Heraldica {
  return regla ? HERALDICA[regla] : NEUTRA
}
