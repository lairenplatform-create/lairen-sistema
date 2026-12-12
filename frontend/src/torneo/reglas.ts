// Reglas del torneo para mostrar en la app. Fuente: README → "Reglas del torneo".
// Si cambia una regla en el back, actualizar acá también.

import type { Regla } from '../api/tipos'

export interface TextoRegla {
  /** Una línea, para debajo del título de la tabla. */
  resumen: string
  /** Detalle, una idea por punto. */
  puntos: string[]
  /** Una aclaración que no repite el resumen (aviso de la página de la tienda). */
  detalle?: string
}

export const REGLA_GENERAL: TextoRegla = {
  resumen: 'Suma de todas las semanas. Al cerrar cada semana se descarta la fecha con menos puntos de cada jugador.',
  puntos: [
    'En cada fecha, una victoria vale 3 puntos, un empate 1 y una derrota 0.',
    'Una semana son 3 fechas, una por tienda. Mientras está abierta, sus fechas suman sin descarte y la tabla es provisoria; la fecha en curso también suma, en vivo.',
    'La semana se cierra cuando sus 3 fechas terminaron o se marcaron como no jugadas. Ahí se descarta la fecha con menos puntos de cada jugador.',
    'Faltar a una fecha vale 0 puntos, y si faltaste, la ausencia es lo que se descarta.',
    'Si una tienda no hace su fecha esa semana, vale 0 para todos.',
  ],
}

/** Desempates, en orden. Los usan la tabla general y las de cada tienda. */
export const DESEMPATES: string[] = [
  'Promedio de oponente (OMW%) en las fechas que cuentan: sin la descartada ni las ausencias.',
  'Cara a cara: gana el que más veces le ganó al otro. Con 3 o más empatados, cuentan las victorias entre ellos.',
  'Mejor puesto en una fecha que cuente; si coincide, el segundo mejor, y así.',
  'Si sigue igual, comparten la posición.',
]

/** Lo que tienen en común las tablas de las tres tiendas. */
export const REGLAS_COMUNES_TIENDA: string[] = [
  'Suman todas las fechas terminadas de esa tienda, sin agrupar por semana.',
  'Faltar vale 0. Siempre cuenta al menos una fecha.',
  'Si dos fechas empatan como la peor, se descarta la más antigua.',
]

export const REGLAS_TIENDA: Record<Regla, TextoRegla> = {
  DEALERS: {
    resumen: 'Cada fecha jugada suma +1 por asistencia y se descarta la peor fecha.',
    detalle: 'El +1 cuenta solo en esta tabla, no en la general.',
    puntos: [
      'A los puntos de cada fecha se les suma +1 por asistir (solo en esta tabla, no en la general).',
      'Se descarta la peor fecha, contando el +1.',
    ],
  },
  ANTIGUA: {
    resumen: 'Se descartan las 2 peores fechas.',
    detalle: 'Con 2 o 3 fechas jugadas en la tienda cuenta la mejor; con 4, las 2 mejores.',
    puntos: [
      'Se descartan las 2 fechas con menos puntos.',
      'Con 2 o 3 fechas jugadas en la tienda cuenta la mejor; con 4, las 2 mejores.',
    ],
  },
  CITADEL: {
    resumen: 'Se suman todas las fechas, sin descarte.',
    detalle: 'Tampoco hay punto por asistencia.',
    puntos: ['Cuentan todas las fechas jugadas en la tienda.', 'No hay descarte ni punto por asistencia.'],
  },
}
