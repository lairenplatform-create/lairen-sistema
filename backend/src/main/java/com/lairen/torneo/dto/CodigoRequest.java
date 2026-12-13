package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** @param codigo el código del link del mail */
public record CodigoRequest(@NotBlank @Size(max = 100) String codigo) {
}
