package com.lairen.torneo.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.util.List;

/**
 * Un evento por jugar o en curso, como lo ve el admin.
 *
 * @param anotados     con lugar, si todavía no empezó
 * @param ronda        la que se juega ("3", "Cuartos"); null si todavía no hay ninguna
 * @param cupos        cuántos da hoy, con los de más: en un regional, según los anotados
 */
public record EventoDelAdminResponse(@JsonUnwrapped EventoResponse evento, long anotados, String ronda, Long ligaId, int pasesExtra, String pasesMotivo, int cupos, List<JuezEventoResponse> jueces) {
}
