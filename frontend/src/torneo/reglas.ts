// Reglas del torneo para mostrar en la app. Fuente: README → "Reglas del torneo".
// Si cambia una regla en el back, actualizar acá también.

interface TextoRegla {
  /** Una línea, para debajo del título de la tabla. */
  resumen: string
  /** Detalle, una idea por punto. */
  puntos: string[]
}

export const REGLA_GENERAL: TextoRegla = {
  resumen: 'Suma las fechas de las ligas del Entretienda. Al cerrar cada semana se descarta la fecha con menos puntos de cada jugador.',
  puntos: [
    'En cada fecha, una victoria vale 3 puntos, un empate 1 y una derrota 0.',
    'Suman las fechas de las ligas que eligió el admin para este Entretienda.',
    'Una semana va de lunes a domingo. Mientras está abierta, sus fechas suman sin descarte y la tabla es provisoria; la fecha en curso también suma, en vivo.',
    'La semana se cierra cuando terminaron todas sus fechas. Ahí se descarta la fecha con menos puntos de cada jugador.',
    'Faltar a una fecha vale 0 puntos, y si faltaste, la ausencia es lo que se descarta.',
  ],
}

/** Desempates, en orden. Los usan la tabla general y las de las ligas. */
export const DESEMPATES: string[] = [
  'Promedio de oponente (OMW%) en los eventos que cuentan: sin el descartado ni las ausencias.',
  'Cara a cara: gana el que más veces le ganó al otro. Con 3 o más empatados, cuentan las victorias entre ellos.',
  'Mejor puesto en un evento que cuente; si coincide, el segundo mejor, y así.',
  'Si sigue igual, comparten la posición.',
]
