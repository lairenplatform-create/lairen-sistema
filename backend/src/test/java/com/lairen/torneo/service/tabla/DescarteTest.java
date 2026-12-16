package com.lairen.torneo.service.tabla;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class DescarteTest {

    @Test
    void siempreCuentaAlMenosUnEvento() {
        assertThat(Descarte.cantidadEfectiva(1, 0)).isZero();
        assertThat(Descarte.cantidadEfectiva(1, 1)).isZero();
        assertThat(Descarte.cantidadEfectiva(1, 3)).isEqualTo(1);
    }

    @Test
    void aIgualPuntajeSeDescartaLaMasAntigua() {
        assertThat(Descarte.elegir(List.of(5, 8, 5), List.of(false, false, false), 1)).containsExactly(0);
    }

    @Test
    void unaAusenciaSeDescartaAntesQueUnCeroJugado() {
        assertThat(Descarte.elegir(List.of(0, 0, 7), List.of(false, true, false), 1)).containsExactly(1);
    }
}
