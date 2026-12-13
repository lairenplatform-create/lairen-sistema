package com.lairen.torneo.dto;

import com.lairen.torneo.entity.RolUsuario;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Alta de un usuario de tienda o de un juez (lo hace un admin).
 *
 * @param rol      TIENDA o JUEZ
 * @param username letras, números, punto, guion o guion bajo (3 a 50)
 * @param password al menos 8 caracteres
 * @param nombre   nombre completo; obligatorio para un juez
 * @param tiendaId la tienda que va a manejar o arbitrar
 */
public record UsuarioRequest(
        @NotNull RolUsuario rol,
        @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,50}",
                message = "entre 3 y 50 letras, números, punto, guion o guion bajo") String username,
        @NotBlank @Size(min = 8, max = 72, message = "entre 8 y 72 caracteres") String password,
        @Size(max = 120, message = "hasta 120 caracteres") String nombre,
        @NotNull Long tiendaId) {
}
