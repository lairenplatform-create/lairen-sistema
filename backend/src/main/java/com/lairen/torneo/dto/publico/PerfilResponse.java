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
 * @param posicionGeneral  en el último Entretienda; null si no jugó ninguna de sus fechas
 * @param eventosDisputados fechas que se jugaron en el último Entretienda (terminadas o en curso)
 * @param pasesNacional    B22: los motivos de sus pases al Nacional; vacío si no está clasificado
 * @param pasesConclave    B24: lo mismo con el Cónclave de Campeones
 * @param clasificatorioGratis B24: ganó una Copa y todavía no usó la inscripción gratis a un Clasificatorio
 * @param nacional         B23: su puesto en el último Nacional terminado, solo si quedó entre los 32 primeros; si no, null
 * @param foto             la dirección de su foto en el back, o null
 * @param provincia        dónde juega, si lo dijo y lo muestra
 * @param tiendaId         su tienda de siempre, si la eligió y la muestra
 * @param verResultados    false si eligió no mostrarlos (y no es el que mira): vienen vacíos
 * @param verRivales       lo mismo con sus rivales
 * @param temporada        el año del Nacional al que va su pase, o el de la temporada abierta
 * @param ligas            cómo va en cada liga que jugó (y en el último Entretienda); vacío si no muestra sus resultados
 * @param porTienda        cómo repartió sus puntos entre las tiendas del último Entretienda
 */
public record PerfilResponse(long id, String nombre, Integer posicionGeneral, int totalGeneral,
                             BigDecimal promedioOponente, int eventosJugados, int eventosDisputados,
                             Balance record, Double porcentajeVictorias, List<PorTienda> porTienda,
                             List<EventoJugado> historial, List<String> pasesNacional,
                             List<String> pasesConclave, boolean clasificatorioGratis, Nacional nacional,
                             String foto, String provincia, Long tiendaId, boolean verResultados, boolean verRivales,
                             int temporada, List<SuLiga> ligas) {

    /** @param ganada la liga cerró y salió primero */
    public record SuLiga(String nombre, List<String> tiendas, int puntos, int posicion, boolean ganada, LocalDate desde, LocalDate hasta) {
    }

    public record Nacional(long eventoId, String evento, int posicion) {
    }

    /**
     * @param puntosBrutos  suma de los puntos que hizo en esa tienda
     * @param porcentaje    qué parte de sus puntos brutos hizo en esa tienda (0 a 100)
     */
    public record PorTienda(long tiendaId, String tienda, int puntosBrutos, Double porcentaje) {
    }

    /**
     * Un evento que jugó.
     *
     * @param jugaron           cuántos jugaron
     * @param descartadaGeneral true si es la que se descarta de su semana en la tabla general
     */
    public record EventoJugado(long eventoId, long tiendaId, String tienda, LocalDate dia,
                              EstadoEvento estado, int posicion, int puntos, Balance record,
                              boolean descartadaGeneral, TipoEvento tipo, String nombre,
                              int jugaron, boolean deLiga) {
    }
}
