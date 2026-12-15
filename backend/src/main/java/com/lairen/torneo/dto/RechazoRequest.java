package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Por qué el admin rechaza el pedido de una tienda: le llega por mail a quien la pidió. */
public record RechazoRequest(@NotBlank @Size(max = 500) String motivo) {
}
