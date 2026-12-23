package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Terminar la cuenta que armó una tienda: el código del mail, la contraseña y, si quiere, dónde juega. */
public record TerminarCuentaRequest(
        @NotBlank @Size(max = 200) String codigo,
        @NotBlank @Size(min = 8, max = 72, message = "entre 8 y 72 caracteres")
        @Pattern(regexp = "(?=.*\\p{L})(?=.*\\d).*", message = "tiene que tener letras y números") String password,
        @Size(max = 40) String provincia) {
}
