package com.lairen.torneo.dto;

/** B20: el evento del repechaje (null si se resolvió sin jugarlo) y qué pasó, para mostrarlo. */
public record RepechajeResponse(Long eventoId, String mensaje) {
}
