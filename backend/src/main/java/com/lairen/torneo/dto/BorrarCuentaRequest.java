package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** @param clave la contraseña de ahora */
public record BorrarCuentaRequest(@NotBlank(message = "escribí tu contraseña") @Size(max = 200) String clave) {
}
