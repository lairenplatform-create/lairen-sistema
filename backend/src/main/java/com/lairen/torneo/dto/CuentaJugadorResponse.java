package com.lairen.torneo.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Una cuenta de jugador, como la ve el admin en la lista. */
public record CuentaJugadorResponse(long jugadorId, String nombre, String username, String email, long sanciones) {

    /** Con todo lo suyo. */
    public record Detalle(long jugadorId, String nombre, String username, String email, Instant creadoEn,
                          List<SuSancion> sanciones, List<Jugado> jugados, List<HistorialSinCuenta> sumados) {
    }

    /** @param ronda la que se jugaba; null en una advertencia vieja */
    public record SuSancion(long id, String texto, String motivo, String evento, Integer ronda, LocalDate dia) {
    }
}
