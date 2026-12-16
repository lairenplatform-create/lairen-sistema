package com.lairen.torneo.service.tabla;

import java.util.List;

/**
 * Una semana para la tabla general.
 *
 * @param cerrada true cuando tiene un evento por tienda y todas están resueltas
 *                (terminadas con su sincronización final, o no jugadas). Solo entonces se descarta.
 * @param eventos  eventos de la semana en orden cronológico. Un evento no jugado va con el
 *                standing vacío: vale 0 para todos.
 */
public record SemanaParaTabla(int numero, boolean cerrada, List<EventoParaTabla> eventos) {
}
