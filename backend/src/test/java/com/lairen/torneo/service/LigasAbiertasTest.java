package com.lairen.torneo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class LigasAbiertasTest {

    private final LigaService ligas = mock(LigaService.class);

    @Test
    void muchosALaVezLaCalculanUnaSolaVez() {
        when(ligas.abiertas()).thenReturn(List.of());
        LigasAbiertas abiertas = new LigasAbiertas(ligas, Duration.ofMinutes(1));
        IntStream.range(0, 50).parallel().forEach(i -> assertThat(abiertas.listar()).isEmpty());
        verify(ligas, times(1)).abiertas();
    }

    @Test
    void vencidaSeVuelveACalcular() {
        when(ligas.abiertas()).thenReturn(List.of());
        LigasAbiertas abiertas = new LigasAbiertas(ligas, Duration.ZERO);
        abiertas.listar();
        abiertas.listar();
        verify(ligas, times(2)).abiertas();
    }
}
