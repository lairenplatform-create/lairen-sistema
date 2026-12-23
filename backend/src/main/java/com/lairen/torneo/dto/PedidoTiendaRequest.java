package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Los datos de una tienda nueva, al pedirla o al corregir el pedido (B3).
 *
 * @param diasJuego los días en que juega: "Lunes" a "Domingo", al menos uno
 * @param provincia provincia o país ("CABA", "Córdoba", "Uruguay"...)
 * @param ciudad    ciudad o barrio (opcional)
 * @param whatsapp  para que el admin confirme que la tienda es suya; no se publica
 * @param instagram usuario de Instagram, con o sin la arroba (opcional: vacío o null es que no tiene)
 * @param logo      PNG, JPG o WebP de hasta 300 KB, en base64 (opcional)
 */
public record PedidoTiendaRequest(
        @NotBlank @Size(max = 60) String nombre,
        @NotEmpty @Size(max = 7) List<@NotBlank String> diasJuego,
        @NotBlank @Size(max = 200) String direccion,
        @NotBlank @Size(max = 40) String provincia,
        @Size(max = 80) String ciudad,
        @NotBlank @Pattern(regexp = "\\+?[0-9 ()-]{6,30}", message = "tiene que ser un número de teléfono") String whatsapp,
        @Pattern(regexp = "(@?[A-Za-z0-9._]{1,30})?", message = "tiene que ser un usuario de Instagram") String instagram,
        byte[] logo) {
}
