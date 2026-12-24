package com.lairen.torneo.service;

import com.lairen.torneo.dto.publico.EventoDetalleResponse;
import com.lairen.torneo.dto.publico.VivoResponse;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongFunction;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * El detalle y las mesas en vivo de cada evento, guardados unos segundos: en un torneo grande los piden cientos de
 * celulares a la vez y así se arman una sola vez. Lo que cambia el evento (rondas, resultados, premios) los borra.
 * Está fuera de los otros servicios para que los que esperan no ocupen una conexión a la base.
 */
@Service
public class EventosGuardados {

    private record Guardado<T>(T valor, long desde) {
    }

    private final ConsultaService consultas;
    private final MesaService mesas;
    private final long duracion;
    // shortcut: en memoria de cada instancia; con varias, lo que cambia en otra se ve al vencer. Compartirlo si molesta
    private final Map<Long, Guardado<EventoDetalleResponse>> detalles = new ConcurrentHashMap<>();
    private final Map<Long, Guardado<VivoResponse>> vivos = new ConcurrentHashMap<>();

    EventosGuardados(ConsultaService consultas, MesaService mesas, @Value("${torneo.eventos-guardados}") Duration duracion) {
        this.consultas = consultas;
        this.mesas = mesas;
        this.duracion = duracion.toNanos();
    }

    public EventoDetalleResponse detalle(long eventoId) {
        return pedir(detalles, eventoId, consultas::evento);
    }

    public VivoResponse vivo(long eventoId) {
        return pedir(vivos, eventoId, mesas::vivo).alDia();
    }

    public void borrar(long eventoId) {
        detalles.remove(eventoId);
        vivos.remove(eventoId);
    }

    /** compute hace esperar a los demás que piden ese evento, y también a borrar: no queda guardado algo viejo. */
    private <T> T pedir(Map<Long, Guardado<T>> guardados, long eventoId, LongFunction<T> armar) {
        guardados.values().removeIf(this::vencido);
        return guardados.compute(eventoId, (id, g) -> g != null && !vencido(g) ? g
                : new Guardado<>(armar.apply(id), System.nanoTime())).valor();
    }

    private boolean vencido(Guardado<?> g) {
        return System.nanoTime() - g.desde() >= duracion;
    }
}
