package com.lairen.torneo.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.TipoEvento;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

/** B9: los 5 minutos de ver el mazo van antes de la partida, y en el top el reloj no tiene fin. */
class RelojResponseTest {

    static Evento evento(boolean verMazo) {
        Evento e = new Evento(null, TipoEvento.TORNEO, "Torneo", null);
        e.setRondasSuizas(3);
        e.setRelojRonda(1);
        e.setRelojInicio(Instant.now());
        e.setVerMazo(verMazo);
        return e;
    }

    @Test
    void sinVerMazoSonTreintaYCincoMasDiez() {
        Evento e = evento(false);
        RelojResponse r = RelojResponse.de(e, 1);
        assertThat(r.finMazo()).isNull();
        assertThat(r.viendoMazo()).isFalse();
        assertThat(Duration.between(r.inicio(), r.finPartida())).isEqualTo(Duration.ofMinutes(35));
        assertThat(Duration.between(r.finPartida(), r.finAdicional())).isEqualTo(Duration.ofMinutes(10));
    }

    @Test
    void conVerMazoLaPartidaArrancaALosCincoMinutos() {
        RelojResponse r = RelojResponse.de(evento(true), 1);
        assertThat(Duration.between(r.inicio(), r.finMazo())).isEqualTo(Duration.ofMinutes(5));
        assertThat(Duration.between(r.inicio(), r.finPartida())).isEqualTo(Duration.ofMinutes(40));
        assertThat(r.viendoMazo()).isTrue();
    }

    @Test
    void enElTopNoHayFin() {
        Evento e = evento(true);
        e.setRelojRonda(4); // después de las 3 suizas
        RelojResponse r = RelojResponse.de(e, 4);
        assertThat(r.finPartida()).isNull();
        assertThat(r.finAdicional()).isNull();
        assertThat(r.finMazo()).isNotNull(); // los 5 minutos de ver el mazo siguen
    }
}
