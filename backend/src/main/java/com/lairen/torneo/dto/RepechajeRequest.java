package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;

/** B20: la tienda solo elige el día y la hora (de Argentina); quiénes juegan sale de la tabla final. */
public record RepechajeRequest(@NotNull LocalDateTime inicio) {
}
