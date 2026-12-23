// Clases de los botones de la maqueta, para usarlas igual en links y en botones.

const BASE = 'inline-flex items-center justify-center gap-2 min-h-12 px-5 font-label-md text-label-md uppercase text-center transition-colors disabled:opacity-50'
export const BOTON_PRINCIPAL = `${BASE} bg-primary text-on-primary hover:bg-primary-fixed`
export const BOTON_SECUNDARIO = `${BASE} bg-surface-container-high text-on-surface hover:bg-surface-container-highest`
/** Lo que no se puede deshacer. */
export const BOTON_PELIGRO = `${BASE} border border-[#a12a2a] text-error hover:bg-error-container/40`
/** El chico, con texto normal: "Google Maps", "Agregar al calendario". */
export const BOTON_CHICO = 'inline-flex items-center gap-2 min-h-11 px-4 bg-surface-container-high text-on-surface hover:bg-surface-container-highest font-body-sm text-body-sm font-semibold whitespace-nowrap transition-colors'
export const BOTON_CHICO_DORADO = 'inline-flex items-center gap-2 min-h-11 px-4 bg-primary text-on-primary hover:bg-primary-fixed font-body-sm text-body-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-60'
/** Fila que se puede tocar; la que tiene algo mío va en dorado oscuro. */
export const filaClara = (mia: boolean) => (mia ? 'bg-dorado-oscuro hover:bg-secondary-container' : 'bg-surface-container-low hover:bg-surface-container-high')
/** Títulos de las pantallas de tienda, juez y admin. */
export const TITULO = 'font-headline-lg text-[32px] md:text-[46px] leading-[1.1] font-semibold text-balance text-on-surface'
export const SUBTITULO = 'font-headline-sm text-2xl md:text-[28px] leading-[1.2] font-semibold text-on-surface'
export const ENLACE = 'min-h-11 text-sm text-primary underline hover:text-primary-fixed disabled:opacity-50'
/** Aviso de que algo salió bien, y alerta debajo de un campo. */
export const AVISO = 'px-4 py-3.5 bg-dorado-oscuro text-[15px] leading-[22px] font-semibold text-primary-fixed'
export const ALERTA = 'text-[13px] leading-[18px] text-error'
export const CLASE_VOLVER = 'self-start justify-self-start inline-flex items-center gap-2 min-h-11 pl-3.5 pr-4.5 border-[1.5px] border-primary rounded-l-full bg-gradient-to-r from-secondary-container to-[#241a0b] text-primary-fixed font-bold hover:brightness-125'
