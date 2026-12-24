package com.lairen.torneo.dto.publico;

import com.lairen.torneo.dto.MesaResponse.Lado;
import com.lairen.torneo.dto.RelojResponse;
import java.util.List;

/**
 * La ronda en juego de un evento, liviano para preguntar cada 10 segundos: vidas y games de cada mesa
 * y el reloj.
 *
 * @param ronda null si todavía no se publicó ninguna
 */
public record VivoResponse(long eventoId, Integer ronda, String etiqueta, RelojResponse reloj, List<Mesa> mesas) {

    public VivoResponse alDia() {
        return reloj == null ? this : new VivoResponse(eventoId, ronda, etiqueta, reloj.alDia(), mesas);
    }

    /** b null = bye. Con el resultado reportado, enJuego es false. */
    public record Mesa(Integer mesa, Lado a, Lado b, boolean enJuego, Long ganadorId, Integer gamesGanador,
                       Integer gamesPerdedor, Integer turnoAdicional) {
    }
}
