package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * @param actual la contraseña de ahora
 * @param nueva  mínimo 8 caracteres, con letras y números
 */
public record CambioClaveRequest(@NotBlank @Size(max = 200) String actual, @NotBlank @Size(max = 200) String nueva) {
}
