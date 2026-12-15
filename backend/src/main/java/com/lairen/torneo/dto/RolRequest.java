package com.lairen.torneo.dto;

import com.lairen.torneo.entity.RolTienda;
import jakarta.validation.constraints.NotNull;

/** El rol nuevo de alguien del equipo. */
public record RolRequest(@NotNull RolTienda rol) {
}
