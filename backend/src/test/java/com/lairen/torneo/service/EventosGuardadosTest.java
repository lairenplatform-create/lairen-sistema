package com.lairen.torneo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lairen.torneo.dto.RelojResponse;
import com.lairen.torneo.dto.publico.VivoResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class EventosGuardadosTest {

    private final MesaService mesas = mock(MesaService.class);
    private final Instant antes = Instant.now().minusSeconds(8);

    private EventosGuardados con(Duration duracion) {
        when(mesas.vivo(1)).thenReturn(new VivoResponse(1, 1, "1",
                new RelojResponse(1, antes, null, null, antes, null, null), List.of()));
        return new EventosGuardados(mock(ConsultaService.class), mesas, duracion);
    }

    @Test
    void muchosALaVezLoArmanUnaSolaVezConLaHoraDeAhora() {
        EventosGuardados guardados = con(Duration.ofMinutes(1));
        IntStream.range(0, 50).parallel().forEach(i -> guardados.vivo(1));
        verify(mesas, times(1)).vivo(1);
        assertThat(guardados.vivo(1).reloj().ahora()).isAfter(antes.plusSeconds(7)); // si no, el reloj del celular atrasa
    }

    @Test
    void vencidoOBorradoSeVuelveAArmar() {
        EventosGuardados vencido = con(Duration.ZERO);
        vencido.vivo(1);
        vencido.vivo(1);
        verify(mesas, times(2)).vivo(1);

        EventosGuardados guardados = con(Duration.ofMinutes(1));
        guardados.vivo(1);
        guardados.borrar(1);
        guardados.vivo(1);
        verify(mesas, times(4)).vivo(1);
    }
}
