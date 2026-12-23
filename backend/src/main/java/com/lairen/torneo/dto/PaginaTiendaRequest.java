package com.lairen.torneo.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;
import java.util.List;

/**
 * Lo que edita el dueño en "Mi página" (B4). Los opcionales pueden venir vacíos.
 *
 * @param horarios cada día que abre, con su horario
 * @param whatsapp WhatsApp público: lo ven todos los jugadores
 * @param web      con http:// o https://
 */
public record PaginaTiendaRequest(
        @NotBlank @Size(max = 60) String nombre,
        @Size(max = 1000) String presentacion,
        @NotNull @Size(max = 7) List<@Valid @NotNull HorarioRequest> horarios,
        @NotBlank @Size(max = 200) String direccion,
        @NotBlank @Size(max = 40) String provincia,
        @Size(max = 80) String ciudad,
        @Pattern(regexp = "(@?[A-Za-z0-9._]{1,30})?", message = "tiene que ser un usuario de Instagram") String instagram,
        @Pattern(regexp = "(\\+?[0-9 ()-]{6,30})?", message = "tiene que ser un número de teléfono") String whatsapp,
        @Size(max = 200) @Pattern(regexp = "(https?://\\S+)?", message = "tiene que empezar con http:// o https://") String web) {

    public record HorarioRequest(@NotBlank String dia, @NotNull LocalTime desde, @NotNull LocalTime hasta) {
    }
}
