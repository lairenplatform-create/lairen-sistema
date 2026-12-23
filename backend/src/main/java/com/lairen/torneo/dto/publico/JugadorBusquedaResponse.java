package com.lairen.torneo.dto.publico;

/** Un resultado del buscador de jugadores. posicionGeneral es null si no está en la tabla general; lugar ("CABA, juega en Antigua"), si no lo muestra. */
public record JugadorBusquedaResponse(long id, String nombre, Integer posicionGeneral, int totalGeneral, String lugar) {
}
