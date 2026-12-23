package com.lairen.torneo.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Registro de un jugador.
 *
 * @param nombre   nombre y apellido
 * @param username letras, números, punto, guion o guion bajo (3 a 50)
 * @param email    a donde llega el link para confirmar la cuenta
 * @param provincia dónde juega; null o vacío si no lo dice
 * @param password mínimo 8 caracteres, con letras y números
 */
public record RegistroRequest(
        @NotBlank(message = "poné tu nombre y apellido") @Size(max = 120, message = "hasta 120 caracteres") String nombre,
        @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,50}",
                message = "entre 3 y 50 letras, números, punto, guion o guion bajo") String username,
        @NotBlank @Email(message = "no es un email válido") @Size(max = 254) String email,
        @NotBlank @Size(min = 8, max = 72, message = "entre 8 y 72 caracteres")
        @Pattern(regexp = "(?=.*\\p{L})(?=.*\\d).*", message = "tiene que tener letras y números") String password,
        @Size(max = 40) String provincia) {
}
