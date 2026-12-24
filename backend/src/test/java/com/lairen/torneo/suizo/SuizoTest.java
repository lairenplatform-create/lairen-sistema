package com.lairen.torneo.suizo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;

class SuizoTest {

    static PartidoSuizo gano(int ronda, long ganador, long perdedor) {
        return new PartidoSuizo(ronda, ganador, perdedor, ganador, 2, 1, false);
    }

    @Test
    void standingConPuntosYDesempates() {
        // A le gana a B y a C; B le gana a D; C empata con D (1-1); ronda 1 D tiene bye... simplificado
        List<PartidoSuizo> ps = List.of(
                gano(1, 1, 2), new PartidoSuizo(1, 3, 4L, null, 1, 1, false),
                gano(2, 1, 3), gano(2, 2, 4));
        List<FilaSuizo> s = Standing.calcular(List.of(1L, 2L, 3L, 4L), ps);
        assertThat(s).extracting(FilaSuizo::jugadorId).containsExactly(1L, 2L, 3L, 4L);
        FilaSuizo a = s.getFirst();
        assertThat(a.puntos()).isEqualTo(6);
        assertThat(a.victorias()).isEqualTo(2);
        // rivales de A: B (3 pts en 2 = 0.5) y C (1 pt en 2 = 0.1667 → 0.333)
        assertThat(a.omw()).isCloseTo((0.5 + 1.0 / 3) / 2, within(1e-9));
        assertThat(a.gw()).isCloseTo(4.0 / 6, within(1e-9));
        assertThat(s.get(2).empates()).isEqualTo(1);
    }

    @Test
    void elByeValeUnaVictoria2a0YNoCuentaComoRival() {
        List<FilaSuizo> s = Standing.calcular(List.of(1L, 2L), List.of(new PartidoSuizo(1, 1, null, 1L, 2, 0, false)));
        assertThat(s.getFirst().puntos()).isEqualTo(3);
        assertThat(s.getFirst().omw()).isZero();
        assertThat(s.getFirst().gw()).isEqualTo(1.0);
    }

    @Test
    void losPartidosEnJuegoNoCuentan() {
        List<FilaSuizo> s = Standing.calcular(List.of(1L, 2L), List.of(new PartidoSuizo(1, 1, 2L, null, null, null, true)));
        assertThat(s).allMatch(f -> f.puntos() == 0 && f.victorias() + f.derrotas() + f.empates() == 0);
    }

    @Test
    void rondaUnoAlAzarConByeYSinRepetidos() {
        List<Long> jugadores = LongStream.rangeClosed(1, 7).boxed().toList();
        Emparejador.Ronda r = Emparejador.armar(jugadores, Map.of(), Set.of(), true, new Random(1));
        assertThat(r.mesas()).hasSize(4);
        assertThat(r.mesas().stream().filter(m -> m.b() == null)).hasSize(1);
        assertThat(r.mesas().stream().flatMap(m -> m.b() == null ? java.util.stream.Stream.of(m.a()) : java.util.stream.Stream.of(m.a(), m.b())))
                .containsExactlyInAnyOrderElementsOf(jugadores);
        assertThat(r.repetidas()).isEmpty();
    }

    @Test
    void elByeVaAlUltimoQueNoTuvoBye() {
        Emparejador.Ronda r = Emparejador.armar(List.of(1L, 2L, 3L), Map.of(), Set.of(3L), false, new Random(1));
        assertThat(r.mesas().getLast()).isEqualTo(new Mesa(2, null));
        assertThat(r.mesas().getFirst()).isEqualTo(new Mesa(1, 3L));
    }

    @Test
    void emparejaAlMasCercanoSinRepetir() {
        Map<Long, Set<Long>> rivales = new HashMap<>();
        juntar(rivales, 1, 2);
        juntar(rivales, 3, 4);
        Emparejador.Ronda r = Emparejador.armar(List.of(1L, 2L, 3L, 4L), rivales, Set.of(), false, new Random(1));
        assertThat(r.mesas()).containsExactly(new Mesa(1, 3L), new Mesa(2, 4L));
        assertThat(r.repetidas()).isEmpty();
    }

    @Test
    void siNoHayFormaRepiteLoMinimoYAvisa() {
        // 4 jugadores que ya jugaron todos contra todos
        Map<Long, Set<Long>> rivales = new HashMap<>();
        for (long a = 1; a <= 4; a++) {
            for (long b = a + 1; b <= 4; b++) {
                juntar(rivales, a, b);
            }
        }
        Emparejador.Ronda r = Emparejador.armar(List.of(1L, 2L, 3L, 4L), rivales, Set.of(), false, new Random(1));
        assertThat(r.mesas()).hasSize(2);
        assertThat(r.repetidas()).hasSize(2);

        // solo 1-2 se repetiría si no hay otra: con 1-3, 2-4 libres no repite
        Map<Long, Set<Long>> casi = new HashMap<>();
        juntar(casi, 1, 2);
        juntar(casi, 1, 4);
        juntar(casi, 2, 3);
        Emparejador.Ronda otra = Emparejador.armar(List.of(1L, 2L, 3L, 4L), casi, Set.of(), false, new Random(1));
        assertThat(otra.repetidas()).isEmpty();
        assertThat(otra.mesas()).containsExactly(new Mesa(1, 3L), new Mesa(2, 4L));
    }

    @Test
    void muchosJugadoresVariasRondasSinRepetir() {
        List<Long> jugadores = LongStream.rangeClosed(1, 32).boxed().toList();
        Map<Long, Set<Long>> rivales = new HashMap<>();
        Random azar = new Random(7);
        List<Long> orden = new ArrayList<>(jugadores);
        for (int ronda = 1; ronda <= 5; ronda++) {
            Emparejador.Ronda r = Emparejador.armar(orden, rivales, Set.of(), ronda == 1, azar);
            assertThat(r.repetidas()).isEmpty();
            r.mesas().forEach(m -> juntar(rivales, m.a(), m.b()));
            java.util.Collections.shuffle(orden, azar);
        }
    }

    @Test
    void rondasPropuestas() {
        assertThat(Emparejador.rondasPropuestas(6)).isEqualTo(3);
        assertThat(Emparejador.rondasPropuestas(9)).isEqualTo(4);
        assertThat(Emparejador.rondasPropuestas(32)).isEqualTo(5);
        assertThat(Emparejador.rondasPropuestas(33)).isEqualTo(6);
        assertThat(Emparejador.rondasPropuestas(128)).isEqualTo(7);
        assertThat(Emparejador.rondasPropuestas(129)).isEqualTo(8);
        assertThat(Emparejador.rondasPropuestas(190)).isEqualTo(8); // el Nacional 2026
        assertThat(Emparejador.rondasPropuestas(256)).isEqualTo(8);
        assertThat(Emparejador.rondasPropuestas(512)).isEqualTo(9);
        assertThat(Emparejador.rondasPropuestas(2)).isEqualTo(3);
    }

    @Test
    void corte() {
        assertThat(Corte.tamano(8, 20)).isEqualTo(8);
        assertThat(Corte.tamano(8, 6)).isEqualTo(6);
        assertThat(Corte.tamano(4, 3)).isEqualTo(3);
        assertThat(Corte.tamano(4, 1)).isNull();
        assertThat(Corte.tamano(null, 20)).isNull();
        assertThat(Corte.rondas(8)).isEqualTo(3);
        assertThat(Corte.etiqueta(8)).isEqualTo("Cuartos");
        assertThat(Corte.etiqueta(16)).isEqualTo("Top 16");
        assertThat(Corte.ordenDeLlave(8)).containsExactly(1, 8, 4, 5, 2, 7, 3, 6);
        assertThat(Corte.primeraRonda(List.of(10L, 20L, 30L, 40L)))
                .containsExactly(new Mesa(10, 40L), new Mesa(20, 30L));
        assertThat(Corte.siguiente(List.of(10L, 30L))).containsExactly(new Mesa(10, 30L));
    }

    @Test
    void repechajeConLlaveCompletaYByesAlAzar() {
        assertThat(Corte.llave(1)).isNull();
        assertThat(Corte.llave(2)).isEqualTo(2);
        assertThat(Corte.llave(3)).isEqualTo(4);
        assertThat(Corte.llave(4)).isEqualTo(4);
        assertThat(Corte.llave(5)).isEqualTo(8);
        assertThat(Corte.llave(8)).isEqualTo(8);
        List<Long> jugadores = List.of(1L, 2L, 3L, 4L, 5L);
        Set<Long> conBye = new HashSet<>();
        for (int semilla = 0; semilla < 30; semilla++) {
            List<Mesa> mesas = Corte.sorteo(jugadores, 8, new Random(semilla));
            assertThat(mesas).hasSize(4); // 3 byes y una mesa: los 4 ganadores llenan la llave de 8
            assertThat(mesas.stream().filter(m -> m.b() == null)).hasSize(3);
            assertThat(mesas.stream().flatMap(m -> java.util.stream.Stream.of(m.a(), m.b())).filter(java.util.Objects::nonNull))
                    .containsExactlyInAnyOrderElementsOf(jugadores);
            mesas.stream().filter(m -> m.b() == null).forEach(m -> conBye.add(m.a()));
        }
        assertThat(conBye).hasSize(5); // el bye no va siempre a los mismos
    }

    static void juntar(Map<Long, Set<Long>> rivales, long a, long b) {
        juntar(rivales, a, Long.valueOf(b));
    }

    static void juntar(Map<Long, Set<Long>> rivales, long a, Long b) {
        if (b == null) {
            return;
        }
        rivales.computeIfAbsent(a, k -> new HashSet<>()).add(b);
        rivales.computeIfAbsent(b, k -> new HashSet<>()).add(a);
    }
}
