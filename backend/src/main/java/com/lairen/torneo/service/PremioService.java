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

/** Premios de cada evento por rango de puestos (B11). Solo se muestran: no cambian puntos ni tablas. */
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

    /** Reemplaza los premios del evento, en el orden de la lista (una lista vacía los borra). */
    public List<PremioResponse> guardar(long eventoId, List<Premio> nuevos) {
        Evento evento = eventos.buscarPorId(eventoId)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        if (evento.getEstado() == EstadoEvento.NO_JUGADA) {
            throw new DatoInvalidoException("Un evento no jugado no tiene premios");
        }
        Set<String> rangos = new HashSet<>();
        for (Premio p : nuevos) {
            int hasta = hastaDe(p);
            if (hasta < p.desde()) {
                throw new DatoInvalidoException("El rango va del puesto más alto al más bajo: " + p.desde() + "° a " + hasta + "°");
            }
            if (!rangos.add(p.desde() + "-" + hasta)) {
                throw new DatoInvalidoException("El premio del " + p.desde() + "° al " + hasta + "° está repetido");
            }
        }

        premios.borrarPorEvento(eventoId);
        for (int i = 0; i < nuevos.size(); i++) {
            Premio p = nuevos.get(i);
            premios.guardar(new PremioEvento(evento, p.desde(), hastaDe(p), i + 1, p.descripcion().trim()));
        }
        return de(eventoId);
    }

    private static int hastaDe(Premio p) {
        return p.hasta() == null ? p.desde() : p.hasta();
    }
}
