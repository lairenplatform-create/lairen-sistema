package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** @param credencial el ID token que el botón de Google le da al front */
public record GoogleRequest(@NotBlank @Size(max = 8192) String credencial) {
}
