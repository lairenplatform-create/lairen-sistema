package com.lairen.torneo.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.PremioEvento;
import com.lairen.torneo.entity.Usuario;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

/** B11: de cada lista, el primero que le toca. B12: la del juez se suma a la de la tienda. */
class PremioDeTest {

    static final Usuario JUEZ = Mockito.mock(Usuario.class);

    static final List<PremioEvento> PREMIOS = List.of(
            new PremioEvento(null, 1, 1, 1, "Caja"),
            new PremioEvento(null, 1, 8, 2, "Playmat"),
            new PremioEvento(null, 5, 8, 3, "Sobres"),
            new PremioEvento(null, 1, 2, 4, "Promo del juez", JUEZ, null),
            new PremioEvento(null, null, null, 5, "Sorteo", JUEZ, ganador(9L)));

    static Jugador ganador(long id) {
        Jugador j = Mockito.mock(Jugador.class);
        Mockito.when(j.getId()).thenReturn(id);
        return j;
    }

    @Test
    void deCadaListaElPrimeroQueLeToca() {
        assertThat(ConsultaService.premiosDe(1, 10, PREMIOS)).containsExactly("Caja", "Promo del juez");
        assertThat(ConsultaService.premiosDe(2, 10, PREMIOS)).containsExactly("Playmat", "Promo del juez");
        assertThat(ConsultaService.premiosDe(6, 10, PREMIOS)).containsExactly("Playmat"); // Top 8 está antes que 5° a 8°
        assertThat(ConsultaService.premiosDe(9, 10, PREMIOS)).isEmpty();
        assertThat(ConsultaService.premiosDe(9, 9, PREMIOS)).containsExactly("Sorteo"); // el aparte que le dio el juez
    }
}
