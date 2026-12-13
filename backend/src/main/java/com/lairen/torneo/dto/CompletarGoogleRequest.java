package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Primera vez con Google: nombre y usuario.
 *
 * @param permiso el que devolvió /api/auth/google
 */
public record CompletarGoogleRequest(
        @NotBlank @Size(max = 4096) String permiso,
        @NotBlank(message = "poné tu nombre y apellido") @Size(max = 120, message = "hasta 120 caracteres") String nombre,
        @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,50}",
                message = "entre 3 y 50 letras, números, punto, guion o guion bajo") String username) {
}
