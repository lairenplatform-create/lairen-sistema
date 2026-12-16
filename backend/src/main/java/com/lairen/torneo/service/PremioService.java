package com.lairen.torneo.service;

import com.lairen.torneo.dto.PremiosRequest.Premio;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.PremioEvento;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.PremioEventoRepository;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Premios de cada evento por puesto. Solo se muestran: no cambian puntos ni tablas. */
@Service
@RequiredArgsConstructor
@Transactional
public class PremioService {

    private final EventoRepository eventos;
    private final PremioEventoRepository premios;

    @Transactional(readOnly = true)
    public List<PremioResponse> de(long eventoId) {
        return premios.listarPorEvento(eventoId).stream().map(PremioResponse::de).toList();
    }

    /** Reemplaza los premios del evento (una lista vacía los borra). */
    public List<PremioResponse> guardar(long eventoId, List<Premio> nuevos) {
        Evento evento = eventos.buscarPorId(eventoId)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        if (evento.getEstado() == EstadoEvento.NO_JUGADA) {
            throw new DatoInvalidoException("Un evento no jugado no tiene premios");
        }
        Set<Integer> puestos = new HashSet<>();
        for (Premio p : nuevos) {
            if (!puestos.add(p.posicion())) {
                throw new DatoInvalidoException("El puesto " + p.posicion() + " está repetido");
            }
        }

        premios.borrarPorEvento(eventoId);
        premios.flush(); // antes de insertar, por la restricción de un premio por puesto
        nuevos.stream()
                .sorted((a, b) -> Integer.compare(a.posicion(), b.posicion()))
                .forEach(p -> premios.guardar(new PremioEvento(evento, p.posicion(), p.descripcion().trim())));
        return de(eventoId);
    }
}
