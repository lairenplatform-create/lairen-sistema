package com.lairen.torneo.service.tabla;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.lairen.torneo.service.tabla.FilaTabla.EventoDeJugador;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class CalculadoraTablaLigaTest {

    static final long ANA = 1, BETO = 2, CAMI = 3;
    static final Map<Long, String> NOMBRES = Map.of(ANA, "Ana", BETO, "Beto", CAMI, "Cami");

    @Test
    void lasReglasSumanPartidasAsistenciaYExtraAlPrimero() {
        ReglasLiga reglas = new ReglasLiga(3, 1, 0, 0, 2, 5);
        // ronda 1: Ana le gana a Beto; ronda 2: Ana empata con Cami, Beto tiene bye
        List<PartidoParaTabla> suizo = List.of(new PartidoParaTabla(ANA, BETO, ANA), new PartidoParaTabla(ANA, CAMI, null),
                new PartidoParaTabla(BETO, null, BETO));

        assertThat(reglas.puntos(ANA, suizo, 1)).isEqualTo(3 + 1 + 2 + 5);
        assertThat(reglas.puntos(BETO, suizo, 2)).isEqualTo(0 + 3 + 2);
        assertThat(reglas.puntos(CAMI, suizo, 3)).isEqualTo(1 + 2);
        assertThat(new ReglasLiga(2, 1, 1, 0, 0, 0).puntos(BETO, suizo, 2)).isEqualTo(1 + 2);
    }

    @Test
    void descartaLasPeoresFechasYSumaLosAjustes() {
        List<EventoParaTabla> fechas = List.of(
                fecha(10, ANA, 9, BETO, 3),
                fecha(11, ANA, 6),               // Beto faltó
                fecha(12, ANA, 3, BETO, 9));

        List<FilaTabla> tabla = CalculadoraTablaLiga.calcular(fechas, List.of(), NOMBRES, 1, Map.of(BETO, 4, CAMI, -2));

        // Ana: 9 + 6 (descarta el 3); Beto: 3 + 9 (descarta la ausencia) + 4 de ajuste; Cami solo tiene el ajuste
        assertThat(tabla).extracting(FilaTabla::nombre, FilaTabla::total, FilaTabla::eventosJugados)
                .containsExactly(tuple("Beto", 16, 2), tuple("Ana", 15, 3), tuple("Cami", -2, 0));
        assertThat(tabla.get(0).eventos()).extracting(EventoDeJugador::eventoId, EventoDeJugador::descartada)
                .containsExactly(tuple(10L, false), tuple(11L, true), tuple(12L, false));
    }

    private static EventoParaTabla fecha(long id, long j1, int p1, long j2, int p2) {
        return new EventoParaTabla(id, List.of(new ResultadoEnEvento(j1, 1, p1, null), new ResultadoEnEvento(j2, 2, p2, null)));
    }

    private static EventoParaTabla fecha(long id, long j1, int p1) {
        return new EventoParaTabla(id, List.of(new ResultadoEnEvento(j1, 1, p1, null)));
    }
}
