package com.lairen.torneo.service.tabla;

import java.util.List;

/**
 * La tabla general ya calculada.
 *
 * @param provisoria true si hay un evento en curso o una semana abierta: los números pueden cambiar
 */
public record TablaGeneral(boolean provisoria, List<FilaTablaGeneral> filas) {
}
