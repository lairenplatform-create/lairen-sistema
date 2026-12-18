package com.lairen.torneo.service;

import com.lairen.torneo.dto.RepechajeRequest;
import com.lairen.torneo.dto.RepechajeResponse;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.OrigenPase;
import com.lairen.torneo.entity.PosicionLiga;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.LigaRepository;
import com.lairen.torneo.repository.PosicionLigaRepository;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * B20: el repechaje de una liga con pase. Lo arma la tienda al cerrarla o más tarde, eligiendo solo el día. Juegan los
 * 4 mejores de la tabla final sin pase (8 si la jugaron 16 o más), en eliminación directa con cruces y byes al azar.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class RepechajeService {

    private final LigaRepository ligas;
    private final PosicionLigaRepository posiciones;
    private final JugadorRepository jugadores;
    private final PanelTiendaService panel;
    private final PaseService pases;
    private final InscripcionService inscripciones;

    public RepechajeResponse armar(Long usuarioId, long ligaId, RepechajeRequest pedido) {
        Liga liga = ligas.buscarConTienda(ligaId).orElseThrow(() -> new NoEncontradoException("No existe la liga " + ligaId));
        panel.controlarEnTienda(usuarioId, liga.getTienda(), Tarea.EVENTOS);
        if (!liga.repechajePendiente()) {
            throw new DatoInvalidoException(liga.isRepechajeArmado() ? "El repechaje de esta liga ya se armó."
                    : "El repechaje se arma después de cerrar una liga con pase.");
        }
        List<Jugador> juegan = juegan(posiciones.listarDeLiga(ligaId), pases.conPase());
        liga.setRepechajeArmado(true);
        if (juegan.isEmpty()) {
            return new RepechajeResponse(null, "No queda nadie sin pase: esta liga no tiene repechaje.");
        }
        if (juegan.size() == 1) {
            Jugador unico = juegan.getFirst();
            pases.dar(unico, OrigenPase.REPECHAJE, liga, null, "Repechaje de " + liga.getNombre() + " (único sin pase)");
            return new RepechajeResponse(null, unico.getNombre() + " era el único sin pase: va directo al Nacional.");
        }
        Evento evento = inscripciones.crearRepechaje(liga, juegan, pedido.inicio(), usuarioId);
        liga.setRepechaje(evento);
        return new RepechajeResponse(evento.getId(), "Repechaje armado con " + juegan.size() + " jugadores.");
    }

    /** Los mejores de la tabla final que no tienen pase por ninguna vía. */
    private List<Jugador> juegan(List<PosicionLiga> tabla, Set<Long> conPase) {
        return tabla.stream().map(PosicionLiga::getJugadorId).filter(Objects::nonNull)
                .map(id -> jugadores.buscarPorId(id).orElseThrow().principal())
                .filter(j -> !conPase.contains(j.getId())).distinct()
                .limit(cuantos(tabla.size())).toList();
    }

    /** 4 si la liga la jugaron menos de 16; si no, 8. */
    static int cuantos(int jugaron) {
        return jugaron < 16 ? 4 : 8;
    }
}
