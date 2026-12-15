package com.lairen.torneo.dto;

import com.lairen.torneo.entity.RolTienda;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Invitar a alguien al equipo de una tienda.
 *
 * @param usuario su mail o su nombre de usuario (tiene que tener cuenta)
 * @param rol     DUENO, ORGANIZADOR o JUEZ
 */
public record InvitarRequest(@NotBlank @Size(max = 254) String usuario, @NotNull RolTienda rol) {
}
