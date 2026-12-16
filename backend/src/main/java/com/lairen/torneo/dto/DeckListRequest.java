package com.lairen.torneo.dto;

import jakarta.validation.constraints.Size;

/** La deck list que pega el jugador, tal cual (B8); vacía la borra. */
public record DeckListRequest(@Size(max = 5000, message = "como mucho 5000 letras") String texto) {
}
