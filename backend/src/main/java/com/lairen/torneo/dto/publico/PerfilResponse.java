package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.TipoEvento;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Perfil de un jugador. Si se pidió una cuenta unida a otra, es el perfil del principal (ver id).
 *
 * @param id               id del jugador principal (puede no coincidir con el pedido)
 * @param posicionGeneral  null si todavía no jugó ningún evento
 * @param eventosJugados    eventos en las que aparece en el standing
 * @param eventosDisputados eventos que se jugaron en el torneo (terminados o en curso)
 */
public record PerfilResponse(long id, String nombre, Integer posicionGeneral, int totalGeneral,
                             BigDecimal promedioOponente, int eventosJugados, int eventosDisputados,
                             Balance record, Double porcentajeVictorias, List<PorTienda> porTienda,
                             List<EventoJugado> historial) {

    /**
     * @param puntosBrutos  suma de los puntos que hizo en esa tienda
     * @param porcentaje    qué parte de sus puntos brutos hizo en esa tienda (0 a 100)
     * @param totalTabla    total en la tabla de la tienda; 0 si no jugó ahí
     * @param posicionTabla posición en la tabla de la tienda; null si no jugó ahí
     */
    public record PorTienda(long tiendaId, String tienda, int puntosBrutos, Double porcentaje, int totalTabla,
                            Integer posicionTabla) {
    }

    /**
     * Un evento que jugó.
     *
     * @param descartadaGeneral true si es la que se descarta de su semana en la tabla general
     */
    public record EventoJugado(long eventoId, Integer semana, long tiendaId, String tienda, LocalDate dia,
                              EstadoEvento estado, int posicion, int puntos, Balance record,
                              boolean descartadaGeneral, TipoEvento tipo, String nombre) {
    }
}
