package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;

/** El día y la hora (de Argentina) de una fecha de la liga o de su repechaje. */
public record CuandoRequest(@NotNull LocalDateTime inicio) {
}
