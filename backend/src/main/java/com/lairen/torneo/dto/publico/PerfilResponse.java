package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.EstadoFecha;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Perfil de un jugador. Si se pidió una cuenta unida a otra, es el perfil del principal (ver id).
 *
 * @param id               id del jugador principal (puede no coincidir con el pedido)
 * @param posicionGeneral  null si todavía no jugó ninguna fecha
 * @param fechasJugadas    fechas en las que aparece en el standing
 * @param fechasDisputadas fechas que se jugaron en el torneo (terminadas o en curso)
 */
public record PerfilResponse(long id, String nombre, Integer posicionGeneral, int totalGeneral,
                             BigDecimal promedioOponente, int fechasJugadas, int fechasDisputadas,
                             Balance record, Double porcentajeVictorias, List<PorTienda> porTienda,
                             List<FechaJugada> historial) {

    /**
     * @param puntosBrutos  suma de los puntos que hizo en esa tienda
     * @param porcentaje    qué parte de sus puntos brutos hizo en esa tienda (0 a 100)
     * @param totalTabla    total en la tabla de la tienda (con su regla); 0 si no jugó ahí
     * @param posicionTabla posición en la tabla de la tienda; null si no jugó ahí
     */
    public record PorTienda(long tiendaId, String tienda, int puntosBrutos, Double porcentaje, int totalTabla,
                            Integer posicionTabla) {
    }

    /**
     * Una fecha que jugó.
     *
     * @param descartadaGeneral true si es la que se descarta de su semana en la tabla general
     * @param descartadaTienda  true si se descarta en la tabla de su tienda
     */
    public record FechaJugada(long fechaId, int semana, long tiendaId, String tienda, LocalDate dia,
                              EstadoFecha estado, int posicion, int puntos, Balance record,
                              boolean descartadaGeneral, boolean descartadaTienda) {
    }
}
