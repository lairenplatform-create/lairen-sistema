package com.lairen.torneo.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.lairen.torneo.entity.PremioEvento;
import java.util.List;
import org.junit.jupiter.api.Test;

/** B11: cada jugador se lleva solo el primero de la lista que le toca. */
class PremioDeTest {

    static final List<PremioEvento> PREMIOS = List.of(
            new PremioEvento(null, 1, 1, 1, "Caja"),
            new PremioEvento(null, 1, 8, 2, "Playmat"),
            new PremioEvento(null, 5, 8, 3, "Sobres"));

    @Test
    void cadaUnoSeLlevaElPrimeroQueLeToca() {
        assertThat(ConsultaService.premioDe(1, PREMIOS)).isEqualTo("Caja");
        assertThat(ConsultaService.premioDe(2, PREMIOS)).isEqualTo("Playmat");
        assertThat(ConsultaService.premioDe(6, PREMIOS)).isEqualTo("Playmat"); // Top 8 está antes que 5° a 8°
        assertThat(ConsultaService.premioDe(9, PREMIOS)).isNull();
    }
}
