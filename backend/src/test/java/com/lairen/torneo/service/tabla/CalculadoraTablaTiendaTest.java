package com.lairen.torneo.service.tabla;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.groups.Tuple.tuple;

import com.lairen.torneo.service.tabla.FilaTabla.FechaDeJugador;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

class CalculadoraTablaTiendaTest {

    static final long MATEO = 1, CARLOS = 2, ANA = 3, BETO = 4, LUCIA = 5;
    static final Map<Long, String> NOMBRES = Map.of(
            MATEO, "Mateo", CARLOS, "Carlos", ANA, "Ana", BETO, "beto", LUCIA, "Lucía");

    static ResultadoEnFecha r(long jugador, int posicion, int puntos, String dato) {
        return new ResultadoEnFecha(jugador, posicion, puntos, dato == null ? null : new BigDecimal(dato));
    }

    static FechaParaTabla fecha(long id, ResultadoEnFecha... resultados) {
        return new FechaParaTabla(id, List.of(resultados));
    }

    static PartidoParaTabla gano(long ganador, long perdedor) {
        return new PartidoParaTabla(ganador, perdedor, ganador);
    }

    @Nested
    class EjemploDelReadme {

        // Mateo 15, 12, ausente, 9 / Carlos 10, 8, 14, 11
        final List<FechaParaTabla> fechas = List.of(
                fecha(10, r(MATEO, 1, 15, "0.5"), r(CARLOS, 2, 10, "0.5")),
                fecha(11, r(MATEO, 1, 12, "0.5"), r(CARLOS, 2, 8, "0.5")),
                fecha(12, r(CARLOS, 1, 14, "0.5")),
                fecha(13, r(CARLOS, 1, 11, "0.5"), r(MATEO, 2, 9, "0.5")));

        @Test
        void armaLaTablaConPosicionFechasJugadasYTotal() {
            List<FilaTabla> tabla = CalculadoraTablaTienda.calcular(fechas, List.of(), NOMBRES);

            assertThat(tabla)
                    .extracting(FilaTabla::posicion, FilaTabla::nombre, FilaTabla::fechasJugadas, FilaTabla::total)
                    .containsExactly(
                            tuple(1, "Carlos", 4, 43),
                            tuple(2, "Mateo", 3, 36));
        }

        @Test
        void elDetalleMarcaLaAusenciaYNoDescartaNinguna() {
            FilaTabla mateo = CalculadoraTablaTienda.calcular(fechas, List.of(), NOMBRES).get(1);

            assertThat(mateo.fechas())
                    .extracting(FechaDeJugador::fechaId, FechaDeJugador::puntos, FechaDeJugador::valor,
                            FechaDeJugador::descartada)
                    .containsExactly(
                            tuple(10L, 15, 15, false),
                            tuple(11L, 12, 12, false),
                            tuple(12L, null, 0, false),
                            tuple(13L, 9, 9, false));
        }

        @Test
        void soloParticipanLosQueJugaronAlgunaFecha() {
            List<FilaTabla> tabla = CalculadoraTablaTienda.calcular(fechas, List.of(), NOMBRES);

            assertThat(tabla).extracting(FilaTabla::jugadorId).containsExactlyInAnyOrder(MATEO, CARLOS);
        }
    }

    @Nested
    class Desempates {

        @Test
        void primeroDesempataElPromedioDeOponente() {
            List<FechaParaTabla> fechas = List.of(
                    fecha(10, r(MATEO, 1, 6, "0.5000000000"), r(CARLOS, 2, 6, "0.6000000000")));

            List<FilaTabla> tabla = CalculadoraTablaTienda.calcular(fechas, List.of(), NOMBRES);

            assertThat(tabla).extracting(FilaTabla::posicion, FilaTabla::nombre)
                    .containsExactly(tuple(1, "Carlos"), tuple(2, "Mateo"));
        }

        @Test
        void sinDatoDeOponenteQuedaUltimoEntreLosEmpatados() {
            List<FechaParaTabla> fechas = List.of(fecha(10, r(MATEO, 1, 6, null), r(CARLOS, 2, 6, "0.1")));

            List<FilaTabla> tabla = CalculadoraTablaTienda.calcular(fechas, List.of(), NOMBRES);

            assertThat(tabla).extracting(FilaTabla::nombre).containsExactly("Carlos", "Mateo");
        }

        @Test
        void despuesDesempataElCaraACara() {
            List<FechaParaTabla> fechas = List.of(fecha(10, r(MATEO, 1, 6, "0.5"), r(CARLOS, 2, 6, "0.5")));

            List<FilaTabla> tabla = CalculadoraTablaTienda.calcular(fechas,
                    List.of(gano(CARLOS, MATEO)), NOMBRES);

            assertThat(tabla).extracting(FilaTabla::posicion, FilaTabla::nombre)
                    .containsExactly(tuple(1, "Carlos"), tuple(2, "Mateo"));
        }

        @Test
        void conTresEmpatadosElCaraACaraEsUnaMiniLiga() {
            List<FechaParaTabla> fechas = List.of(
                    fecha(10, r(MATEO, 1, 6, "0.5"), r(CARLOS, 2, 6, "0.5"), r(LUCIA, 3, 6, "0.5")));
            List<PartidoParaTabla> partidos = List.of(
                    gano(LUCIA, MATEO), gano(LUCIA, CARLOS), gano(MATEO, CARLOS),
                    new PartidoParaTabla(CARLOS, null, CARLOS)); // un bye no suma en el cara a cara

            List<FilaTabla> tabla = CalculadoraTablaTienda.calcular(fechas, partidos, NOMBRES);

            assertThat(tabla).extracting(FilaTabla::posicion, FilaTabla::nombre)
                    .containsExactly(tuple(1, "Lucía"), tuple(2, "Mateo"), tuple(3, "Carlos"));
        }

        @Test
        void unEmpateEnElPartidoNoCuentaComoVictoria() {
            List<FechaParaTabla> fechas = List.of(fecha(10, r(MATEO, 2, 6, "0.5"), r(CARLOS, 1, 6, "0.5")));

            List<FilaTabla> tabla = CalculadoraTablaTienda.calcular(fechas,
                    List.of(new PartidoParaTabla(MATEO, CARLOS, null)), NOMBRES);

            // sigue empatado en el cara a cara: desempata el mejor puesto (Carlos salió 1º)
            assertThat(tabla).extracting(FilaTabla::nombre).containsExactly("Carlos", "Mateo");
        }

        @Test
        void despuesDesempataElMejorPuestoEnUnaFechaQueCuente() {
            List<FechaParaTabla> fechas = List.of(
                    fecha(10, r(MATEO, 3, 6, "0.5"), r(CARLOS, 4, 3, "0.5")),
                    fecha(11, r(CARLOS, 2, 6, "0.5"), r(MATEO, 5, 3, "0.5")));

            List<FilaTabla> tabla = CalculadoraTablaTienda.calcular(fechas, List.of(), NOMBRES);

            // los dos suman 9; el mejor puesto de Carlos es 2º y el de Mateo 3º
            assertThat(tabla).extracting(FilaTabla::nombre, FilaTabla::total)
                    .containsExactly(tuple("Carlos", 9), tuple("Mateo", 9));
        }

        @Test
        void siSigueIgualCompartenPosicionEnOrdenAlfabetico() {
            List<FechaParaTabla> fechas = List.of(
                    fecha(10, r(BETO, 1, 6, "0.5"), r(MATEO, 3, 3, "0.5")),
                    fecha(11, r(ANA, 1, 6, "0.5")));

            List<FilaTabla> tabla = CalculadoraTablaTienda.calcular(fechas, List.of(), NOMBRES);

            // Ana y beto: mismo total, promedio y mejor puesto -> comparten el 1º (sin importar mayúsculas)
            assertThat(tabla).extracting(FilaTabla::posicion, FilaTabla::nombre)
                    .containsExactly(tuple(1, "Ana"), tuple(1, "beto"), tuple(3, "Mateo"));
        }
    }
}
