// Reglas del torneo para mostrar en la app. Fuente: README → "Reglas del torneo".
// Si cambia una regla en el back, actualizar acá también.

interface TextoRegla {
  /** Una línea, para debajo del título de la tabla. */
  resumen: string
  /** Detalle, una idea por punto. */
  puntos: string[]
}

export const REGLA_GENERAL: TextoRegla = {
  resumen: 'Suma de todas las semanas. Al cerrar cada semana se descarta el evento con menos puntos de cada jugador.',
  puntos: [
    'En cada evento, una victoria vale 3 puntos, un empate 1 y una derrota 0.',
    'Una semana son 3 eventos, uno por tienda. Mientras está abierta, sus eventos suman sin descarte y la tabla es provisoria; el evento en curso también suma, en vivo.',
    'La semana se cierra cuando sus 3 eventos terminaron o se marcaron como no jugados. Ahí se descarta el evento con menos puntos de cada jugador.',
    'Faltar a un evento vale 0 puntos, y si faltaste, la ausencia es lo que se descarta.',
    'Si una tienda no hace su evento esa semana, vale 0 para todos.',
  ],
}

/** Desempates, en orden. Los usan la tabla general y las de cada tienda. */
export const DESEMPATES: string[] = [
  'Promedio de oponente (OMW%) en los eventos que cuentan: sin el descartado ni las ausencias.',
  'Cara a cara: gana el que más veces le ganó al otro. Con 3 o más empatados, cuentan las victorias entre ellos.',
  'Mejor puesto en un evento que cuente; si coincide, el segundo mejor, y así.',
  'Si sigue igual, comparten la posición.',
]

/** La tabla de cada tienda: se arma igual en todas. */
export const REGLA_TIENDA: TextoRegla = {
  resumen: 'Se suman todos los eventos terminados de la tienda.',
  puntos: [
    'Cuentan todos los eventos terminados de esa tienda, sin descarte y sin agrupar por semana.',
    'Faltar a un evento vale 0 puntos.',
    'Las tres tiendas suman igual.',
  ],
}
