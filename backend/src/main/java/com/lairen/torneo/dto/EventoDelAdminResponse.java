package com.lairen.torneo.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.util.List;

/**
 * Un evento por jugar o en curso, como lo ve el admin.
 *
 * @param anotados     con lugar, si todavía no empezó
 * @param cupos        cuántos da hoy, con los de más: en un regional, según los anotados
 */
public record EventoDelAdminResponse(@JsonUnwrapped EventoResponse evento, long anotados, Long ligaId, int pasesExtra, String pasesMotivo, int cupos, List<JuezEventoResponse> jueces) {
}
