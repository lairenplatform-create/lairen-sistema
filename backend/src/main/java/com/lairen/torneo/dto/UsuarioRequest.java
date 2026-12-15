package com.lairen.torneo.dto;

import com.lairen.torneo.entity.RolTienda;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Alta de una cuenta para el equipo de una tienda (lo hace un admin).
 *
 * @param rol      DUENO, ORGANIZADOR o JUEZ
 * @param username letras, números, punto, guion o guion bajo (3 a 50)
 * @param password al menos 8 caracteres
 * @param nombre   nombre completo (opcional)
 * @param tiendaId la tienda de su equipo
 */
public record UsuarioRequest(
        @NotNull RolTienda rol,
        @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,50}",
                message = "entre 3 y 50 letras, números, punto, guion o guion bajo") String username,
        @NotBlank @Size(min = 8, max = 72, message = "entre 8 y 72 caracteres") String password,
        @Size(max = 120, message = "hasta 120 caracteres") String nombre,
        @NotNull Long tiendaId) {
}
