package com.lairen.torneo.service.tabla;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.groups.Tuple.tuple;

import com.lairen.torneo.service.tabla.FilaTabla.EventoDeJugador;
import com.lairen.torneo.service.tabla.FilaTablaGeneral.SemanaDeJugador;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class CalculadoraTablaGeneralTest {

    static final long MATEO = 1, CARLOS = 2, LUCIA = 3;
    static final Map<Long, String> NOMBRES = Map.of(MATEO, "Mateo", CARLOS, "Carlos", LUCIA, "Lucía");

    static ResultadoEnEvento r(long jugador, int posicion, int puntos, String dato) {
        return new ResultadoEnEvento(jugador, posicion, puntos, dato == null ? null : new BigDecimal(dato));
    }

    static EventoParaTabla evento(long id, ResultadoEnEvento... resultados) {
        return new EventoParaTabla(id, List.of(resultados));
    }

    static EventoParaTabla noJugada(long id) {
        return new EventoParaTabla(id, List.of());
    }

    static SemanaParaTabla cerrada(int numero, EventoParaTabla... eventos) {
        return new SemanaParaTabla(numero, true, List.of(eventos));
    }

    static SemanaParaTabla abierta(int numero, EventoParaTabla... eventos) {
        return new SemanaParaTabla(numero, false, List.of(eventos));
    }

    /** Ejemplo del README: Antigua, Dealers, Citadel. */
    static SemanaParaTabla semana1() {
        return cerrada(1,
                evento(10, r(CARLOS, 1, 12, "0.5"), r(MATEO, 2, 10, "0.5")),
                evento(11, r(MATEO, 1, 15, "0.5"), r(CARLOS, 2, 10, "0.5")),
                evento(12, r(MATEO, 1, 15, "0.5"), r(CARLOS, 2, 9, "0.5")));
    }

    static List<FilaTablaGeneral> calcular(List<SemanaParaTabla> semanas, PartidoParaTabla... partidos) {
        return CalculadoraTablaGeneral.calcular(semanas, List.of(partidos), NOMBRES);
    }

    @Test
    void ejemploDelReadmeDescartaElPeorEventoDeLaSemana() {
        List<FilaTablaGeneral> tabla = calcular(List.of(semana1()));

        assertThat(tabla).extracting(FilaTablaGeneral::posicion, FilaTablaGeneral::nombre, FilaTablaGeneral::total)
                .containsExactly(tuple(1, "Mateo", 30), tuple(2, "Carlos", 22));

        // Mateo descarta Antigua (10); Carlos descarta Citadel (9)
        assertThat(tabla.get(0).semanas().get(0).eventos()).extracting(EventoDeJugador::descartada)
                .containsExactly(true, false, false);
        assertThat(tabla.get(1).semanas().get(0).eventos()).extracting(EventoDeJugador::descartada)
                .containsExactly(false, false, true);
    }

    @Test
    void unaSemanaAbiertaSumaSinDescarte() {
        List<FilaTablaGeneral> tabla = calcular(List.of(abierta(1,
                evento(10, r(MATEO, 1, 9, "0.5")),
                evento(11, r(MATEO, 1, 3, "0.5")))));

        SemanaDeJugador semana = tabla.get(0).semanas().get(0);
        assertThat(semana.cerrada()).isFalse();
        assertThat(semana.total()).isEqualTo(12);
        assertThat(semana.eventos()).noneMatch(EventoDeJugador::descartada);
    }

    @Test
    void siFaltoAUnEventoSeDescartaLaAusencia() {
        List<FilaTablaGeneral> tabla = calcular(List.of(cerrada(1,
                evento(10, r(MATEO, 1, 3, "0.5")),
                evento(11, r(CARLOS, 1, 9, "0.5")),
                evento(12, r(MATEO, 1, 6, "0.5")))));

        FilaTablaGeneral mateo = tabla.stream().filter(f -> f.jugadorId() == MATEO).findFirst().orElseThrow();
        assertThat(mateo.total()).isEqualTo(9);
        assertThat(mateo.eventosJugados()).isEqualTo(2);
        assertThat(mateo.semanas().get(0).eventos())
                .extracting(EventoDeJugador::ausente, EventoDeJugador::descartada)
                .containsExactly(tuple(false, false), tuple(true, true), tuple(false, false));
    }

    @Test
    void unEventoNoJugadoValeCeroParaTodosYEsLaQueSeDescarta() {
        List<FilaTablaGeneral> tabla = calcular(List.of(cerrada(1,
                evento(10, r(MATEO, 1, 9, "0.5"), r(CARLOS, 2, 6, "0.5")),
                noJugada(11),
                evento(12, r(CARLOS, 1, 9, "0.5"), r(MATEO, 2, 3, "0.5")))));

        assertThat(tabla).extracting(FilaTablaGeneral::nombre, FilaTablaGeneral::total)
                .containsExactly(tuple("Carlos", 15), tuple("Mateo", 12));
        assertThat(tabla.get(0).semanas().get(0).eventos()).extracting(EventoDeJugador::descartada)
                .containsExactly(false, true, false);
    }

    @Test
    void elTotalEsLaSumaDeTodasLasSemanas() {
        List<FilaTablaGeneral> tabla = calcular(List.of(
                semana1(),
                abierta(2, evento(20, r(CARLOS, 1, 9, "0.5"), r(MATEO, 2, 0, "0.5")))));

        // Carlos 22 + 9 = 31; Mateo 30 + 0 = 30
        assertThat(tabla).extracting(FilaTablaGeneral::nombre, FilaTablaGeneral::total, FilaTablaGeneral::eventosJugados)
                .containsExactly(tuple("Carlos", 31, 4), tuple("Mateo", 30, 4));
        assertThat(tabla.get(0).semanas()).extracting(SemanaDeJugador::numero, SemanaDeJugador::total)
                .containsExactly(tuple(1, 22), tuple(2, 9));
    }

    @Test
    void elPromedioDeOponenteExcluyeElEventoDescartado() {
        // los dos suman 18; Mateo descarta el evento con dato 0.9, Carlos la del 0.1
        List<FilaTablaGeneral> tabla = calcular(List.of(cerrada(1,
                evento(10, r(MATEO, 2, 3, "0.9"), r(CARLOS, 1, 9, "0.4")),
                evento(11, r(MATEO, 1, 9, "0.2"), r(CARLOS, 2, 3, "0.1")),
                evento(12, r(MATEO, 1, 9, "0.2"), r(CARLOS, 2, 9, "0.4")))));

        assertThat(tabla).extracting(FilaTablaGeneral::nombre, FilaTablaGeneral::total,
                        FilaTablaGeneral::promedioOponente)
                .containsExactly(
                        tuple("Carlos", 18, new BigDecimal("0.4000000000")),
                        tuple("Mateo", 18, new BigDecimal("0.2000000000")));
    }

    @Test
    void elCaraACaraUsaLosPartidosDeTodoElTorneo() {
        List<FilaTablaGeneral> tabla = calcular(
                List.of(abierta(1,
                        evento(10, r(MATEO, 1, 6, "0.5"), r(CARLOS, 2, 3, "0.5")),
                        evento(11, r(CARLOS, 1, 6, "0.5"), r(MATEO, 2, 3, "0.5")))),
                new PartidoParaTabla(MATEO, CARLOS, MATEO),
                new PartidoParaTabla(CARLOS, MATEO, MATEO));

        // empatan en total, promedio y mejor puesto; sin cara a cara, el orden alfabético pondría a Carlos
        assertThat(tabla).extracting(FilaTablaGeneral::posicion, FilaTablaGeneral::nombre)
                .containsExactly(tuple(1, "Mateo"), tuple(2, "Carlos"));
    }
}
