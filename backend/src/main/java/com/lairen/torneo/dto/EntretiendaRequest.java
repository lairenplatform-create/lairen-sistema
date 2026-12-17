package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * B19: un Entretienda y las ligas que suma.
 *
 * @param ligas ids de ligas aprobadas
 */
public record EntretiendaRequest(@NotBlank(message = "poné un nombre") @Size(max = 80, message = "como mucho 80 letras") String nombre,
                                 @NotEmpty(message = "elegí al menos una liga") List<Long> ligas) {
}
