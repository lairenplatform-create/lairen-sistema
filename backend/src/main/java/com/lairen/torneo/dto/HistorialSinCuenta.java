package com.lairen.torneo.dto;

import java.time.LocalDate;
import java.util.List;

/** Un jugador que anotó una tienda y no tiene cuenta: en qué tiendas jugó, cuántas veces y entre qué días. */
public record HistorialSinCuenta(long jugadorId, String nombre, List<String> tiendas, int eventos, LocalDate desde, LocalDate hasta) {
}
