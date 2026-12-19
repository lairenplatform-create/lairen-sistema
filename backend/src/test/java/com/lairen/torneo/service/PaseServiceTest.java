package com.lairen.torneo.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.lairen.torneo.entity.TipoEvento;
import org.junit.jupiter.api.Test;

class PaseServiceTest {

    @Test
    void elRegionalDaPasesSegunLosQueJugaronYLasCupsDanCuatro() {
        assertThat(PaseService.cupos(TipoEvento.REGIONAL, 3)).isEqualTo(1);
        assertThat(PaseService.cupos(TipoEvento.REGIONAL, 8)).isEqualTo(1);
        assertThat(PaseService.cupos(TipoEvento.REGIONAL, 9)).isEqualTo(2);
        assertThat(PaseService.cupos(TipoEvento.REGIONAL, 16)).isEqualTo(2);
        assertThat(PaseService.cupos(TipoEvento.REGIONAL, 17)).isEqualTo(4);
        assertThat(PaseService.cupos(TipoEvento.REGIONAL, 50)).isEqualTo(4);
        assertThat(PaseService.cupos(TipoEvento.REGIONAL, 51)).isEqualTo(8);
        assertThat(PaseService.cupos(TipoEvento.REGIONAL, 100)).isEqualTo(8);
        assertThat(PaseService.cupos(TipoEvento.REGIONAL, 101)).isEqualTo(16);
        assertThat(PaseService.cupos(TipoEvento.WINTER_CUP, 5)).isEqualTo(4);
        assertThat(PaseService.cupos(TipoEvento.SUMMER_CUP, 200)).isEqualTo(4);
        assertThat(PaseService.cupos(TipoEvento.NACIONAL, 64)).isEqualTo(2);
        assertThat(PaseService.cupos(TipoEvento.COPA, 50)).isEqualTo(1);
        assertThat(PaseService.cupos(TipoEvento.CLASIFICATORIO, 50)).isEqualTo(1);
        assertThat(PaseService.cupos(TipoEvento.CONCLAVE, 50)).isZero();
    }
}
