package com.lairen.torneo.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Los datos de mi cuenta.
 *
 * @param email     si cambia, sigue valiendo el anterior hasta confirmar el nuevo con el link
 * @param clave     su contraseña de ahora: hace falta solo si cambia el email
 * @param provincia dónde juega; null o vacío si no lo dice
 * @param tiendaId  su tienda de siempre; null si no tiene
 */
public record MisDatosRequest(
        @NotBlank(message = "poné tu nombre y apellido") @Size(max = 120, message = "hasta 120 caracteres") String nombre,
        @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,50}",
                message = "entre 3 y 50 letras, números, punto, guion o guion bajo") String username,
        @NotBlank @Email(message = "no es un email válido") @Size(max = 254) String email,
        @Size(max = 200) String clave,
        @Size(max = 40) String provincia, Long tiendaId) {
}
