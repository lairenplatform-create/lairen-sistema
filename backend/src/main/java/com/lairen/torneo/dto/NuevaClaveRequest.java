package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * @param codigo   el código del link del mail de "olvidé mi contraseña"
 * @param password la nueva: mínimo 8 caracteres, con letras y números
 */
public record NuevaClaveRequest(@NotBlank @Size(max = 100) String codigo, @NotBlank @Size(max = 200) String password) {
}
