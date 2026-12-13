package com.lairen.torneo.service.regla;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.lairen.torneo.entity.ReglaEnum;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/** Las reglas de cada tienda, con los ejemplos del README como casos de prueba. */
class ReglaTiendaTest {

    final ReglaTienda dealers = new DealersRegla();
    final ReglaTienda antigua = new AntiguaRegla();
    final ReglaTienda citadel = new CitadelRegla();

    /** null = ausencia */
    static List<Integer> fechas(Integer... puntos) {
        return Arrays.asList(puntos);
    }

    @Nested
    class EjemplosDelReadme {

        @Test
        void dealersSumaUnoPorAsistenciaYDescartaLaPeor() {
            ResultadoRegla mateo = dealers.aplicar(fechas(15, 12, null, 9));
            ResultadoRegla carlos = dealers.aplicar(fechas(10, 8, 14, 11));

            assertThat(mateo.valores()).containsExactly(16, 13, 0, 10);
            assertThat(mateo.descartadas()).containsExactly(2); // la ausencia
            assertThat(mateo.total()).isEqualTo(39);

            assertThat(carlos.valores()).containsExactly(11, 9, 15, 12);
            assertThat(carlos.descartadas()).containsExactly(1); // el 9 (8 + 1)
            assertThat(carlos.total()).isEqualTo(38);
        }

        @Test
        void antiguaDescartaLasDosPeores() {
            ResultadoRegla mateo = antigua.aplicar(fechas(10, 14, 6, 12));
            ResultadoRegla carlos = antigua.aplicar(fechas(12, null, 9, 15));

            assertThat(mateo.descartadas()).containsExactlyInAnyOrder(0, 2); // 10 y 6
            assertThat(mateo.total()).isEqualTo(26);

            assertThat(carlos.descartadas()).containsExactlyInAnyOrder(1, 2); // ausencia y 9
            assertThat(carlos.total()).isEqualTo(27);
        }

        @Test
        void citadelSumaTodoSinDescarte() {
            assertThat(citadel.aplicar(fechas(15, 9, 12, null)).total()).isEqualTo(36);
            assertThat(citadel.aplicar(fechas(9, 13, 10, 11)).total()).isEqualTo(43);
            assertThat(citadel.aplicar(fechas(9, 13, 10, 11)).descartadas()).isEmpty();
        }
    }

    @Nested
    class PocasFechas {

        @Test
        void conUnaFechaNoSeDescartaNada() {
            assertThat(antigua.aplicar(fechas(10)).total()).isEqualTo(10);
            assertThat(dealers.aplicar(fechas(7)).total()).isEqualTo(8);
        }

        @Test
        void antiguaConDosFechasCuentaLaMejor() {
            assertThat(antigua.aplicar(fechas(10, 14)).descartadas()).containsExactly(0);
            assertThat(antigua.aplicar(fechas(10, 14)).total()).isEqualTo(14);
        }

        @Test
        void antiguaConTresFechasCuentaLaMejorYConCuatroLasDosMejores() {
            assertThat(antigua.aplicar(fechas(10, 14, 6)).total()).isEqualTo(14);
            assertThat(antigua.aplicar(fechas(10, 14, 6, 12)).total()).isEqualTo(26);
        }

        @Test
        void losTotalesNuncaBajanAlSumarUnaFecha() {
            List<Integer> puntos = fechas(9, 3, 6, null, 12, 0, 9);
            for (ReglaTienda regla : List.of(dealers, antigua, citadel)) {
                int anterior = 0;
                for (int n = 1; n <= puntos.size(); n++) {
                    int total = regla.aplicar(puntos.subList(0, n)).total();
                    assertThat(total).as("%s con %d fechas", regla.tipo(), n).isGreaterThanOrEqualTo(anterior);
                    anterior = total;
                }
            }
        }

        @Test
        void sinFechasElTotalEsCero() {
            assertThat(dealers.aplicar(List.of()).total()).isZero();
        }
    }

    @Nested
    class QueFechaSeTacha {

        @Test
        void aIgualPuntajeSeTachaLaMasAntigua() {
            assertThat(dealers.aplicar(fechas(5, 8, 5)).descartadas()).containsExactly(0);
            assertThat(antigua.aplicar(fechas(9, 5, 9, 5)).descartadas()).containsExactlyInAnyOrder(1, 3);
            assertThat(antigua.aplicar(fechas(5, 5, 5, 9)).descartadas()).containsExactlyInAnyOrder(0, 1);
        }

        @Test
        void unaAusenciaSeDescartaAntesQueUnCeroJugado() {
            // Antigua no da punto por asistencia: un 0 jugado y una ausencia valen lo mismo
            assertThat(Descarte.elegir(List.of(0, 0, 7), List.of(false, true, false), 1)).containsExactly(1);
        }

        @Test
        void enDealersUnCeroJugadoValeUnoYLeGanaALaAusencia() {
            ResultadoRegla r = dealers.aplicar(fechas(0, null, 6));
            assertThat(r.valores()).containsExactly(1, 0, 7);
            assertThat(r.descartadas()).containsExactly(1);
            assertThat(r.total()).isEqualTo(8);
        }
    }

    @Nested
    class Registro {

        @Test
        void devuelveLaEstrategiaDeCadaTienda() {
            ReglasTienda reglas = new ReglasTienda(List.of(dealers, antigua, citadel));

            assertThat(reglas.de(ReglaEnum.DEALERS)).isSameAs(dealers);
            assertThat(reglas.de(ReglaEnum.ANTIGUA)).isSameAs(antigua);
            assertThat(reglas.de(ReglaEnum.CITADEL)).isSameAs(citadel);
        }

        @Test
        void fallaAlArrancarSiFaltaUnaTienda() {
            assertThatThrownBy(() -> new ReglasTienda(List.of(dealers, antigua)))
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("CITADEL");
        }
    }
}
