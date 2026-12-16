package com.lairen.torneo.service.tabla;

import java.util.List;

/** Un evento terminado con su standing. Los eventos se pasan en orden cronológico. */
public record EventoParaTabla(long eventoId, List<ResultadoEnEvento> resultados) {
}
