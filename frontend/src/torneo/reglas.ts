// Reglas del torneo para mostrar en la app. Fuente: README → "Reglas del torneo".
// Si cambia una regla en el back, actualizar acá también.

interface TextoRegla {
  /** Una línea, para debajo del título de la tabla. */
  resumen: string
  /** Detalle, una idea por punto. */
  puntos: string[]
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

/** La tabla de cada tienda: se arma igual en todas. */
export const REGLA_TIENDA: TextoRegla = {
  resumen: 'Se suman todas las fechas terminadas de la tienda.',
  puntos: [
    'Cuentan todas las fechas terminadas de esa tienda, sin descarte y sin agrupar por semana.',
    'Faltar a una fecha vale 0 puntos.',
    'Las tres tiendas suman igual.',
  ],
}
