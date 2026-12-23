package com.lairen.torneo.dto;

import com.lairen.torneo.entity.RolTienda;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Invitar a alguien al equipo de una tienda.
 *
 * @param email    si ya tiene cuenta, se invita a esa
 * @param username el usuario de la cuenta nueva, si todavía no tiene
 * @param rol      DUENO, ORGANIZADOR o JUEZ
 */
public record InvitarRequest(
        @NotBlank(message = "escribí el email") @Email(message = "no es un email válido") @Size(max = 254) String email,
        @NotBlank(message = "escribí el nombre de usuario") @Pattern(regexp = "[A-Za-z0-9._-]{3,50}",
                message = "entre 3 y 50 letras, números, punto, guion o guion bajo") String username,
        @NotNull RolTienda rol) {
}
