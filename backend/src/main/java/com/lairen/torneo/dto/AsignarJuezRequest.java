package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** B15: a quién asigna el admin como juez del evento, por su usuario o su mail. */
public record AsignarJuezRequest(@NotBlank @Size(max = 120) String usuario) {
}
