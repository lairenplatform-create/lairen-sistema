package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * @param username nombre de usuario o email (los jugadores pueden entrar con cualquiera de los dos).
 *                 Los máximos son holgados: solo evitan textos enormes.
 */
public record LoginRequest(@NotBlank @Size(max = 254) String username, @NotBlank @Size(max = 200) String password) {
}
