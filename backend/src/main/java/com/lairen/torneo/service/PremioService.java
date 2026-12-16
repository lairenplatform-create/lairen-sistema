package com.lairen.torneo.service;

import com.lairen.torneo.dto.PremioJuezRequest;
import com.lairen.torneo.dto.PremiosRequest.Premio;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.PremioEvento;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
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
    private final InscripcionRepository inscripciones;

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

        premios.borrarDeLaTienda(eventoId);
        for (int i = 0; i < nuevos.size(); i++) {
            Premio p = nuevos.get(i);
            premios.guardar(new PremioEvento(evento, p.desde(), hastaDe(p), i + 1, p.descripcion().trim()));
        }
        return de(eventoId);
    }

    /** B12: el juez suma uno, por rango o aparte (con el jugador del evento que lo ganó, si ya se dio). */
    public List<PremioResponse> agregarDelJuez(Evento evento, Usuario juez, PremioJuezRequest pedido) {
        Integer hasta = pedido.desde() == null ? null : pedido.hasta() == null ? pedido.desde() : pedido.hasta();
        if (pedido.desde() == null && pedido.hasta() != null) {
            throw new DatoInvalidoException("Falta desde qué puesto va el premio");
        }
        if (hasta != null && hasta < pedido.desde()) {
            throw new DatoInvalidoException("El rango va del puesto más alto al más bajo: " + pedido.desde() + "° a " + hasta + "°");
        }
        if (pedido.desde() != null && pedido.jugadorId() != null) {
            throw new DatoInvalidoException("Un premio por puesto no se da a mano: lo gana quien quede en ese puesto");
        }
        var jugador = pedido.jugadorId() == null ? null : inscripciones.buscar(evento.getId(), pedido.jugadorId())
                .orElseThrow(() -> new DatoInvalidoException("Ese jugador no juega este evento")).getJugador();
        int orden = premios.listarPorEvento(evento.getId()).stream().mapToInt(PremioEvento::getOrden).max().orElse(0) + 1;
        premios.guardar(new PremioEvento(evento, pedido.desde(), hasta, orden, pedido.descripcion().trim(), juez, jugador));
        return de(evento.getId());
    }

    /** B12: saca uno del juez. Con {@code soloSuyos}, solo si lo cargó ese usuario. */
    public List<PremioResponse> quitarDelJuez(long eventoId, long premioId, Long usuarioId, boolean soloSuyos) {
        PremioEvento p = premios.buscarPorId(premioId).filter(x -> x.getEvento().getId() == eventoId)
                .orElseThrow(() -> new NoEncontradoException("Ese premio no es de este evento"));
        if (!p.delJuez()) {
            throw new SinPermisoException("Ese premio es de la tienda: se cambia desde la lista de premios");
        }
        if (soloSuyos && !p.getCargadoPor().getId().equals(usuarioId)) {
            throw new SinPermisoException("Solo podés sacar los premios que sumaste vos");
        }
        premios.borrar(p);
        premios.flush();
        return de(eventoId);
    }

    private static int hastaDe(Premio p) {
        return p.hasta() == null ? p.desde() : p.hasta();
    }
}
