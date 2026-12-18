package com.lairen.torneo.service;

import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.OrigenPase;
import com.lairen.torneo.entity.PaseNacional;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.repository.LigaRepository;
import com.lairen.torneo.repository.PaseNacionalRepository;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** B20: los pases al Nacional. Un jugador tiene pase si tiene alguno, por cualquier vía; el pase baja en cascada. */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class PaseService {

    private final PaseNacionalRepository pases;
    private final LigaRepository ligas;

    /** Los ids (principales, siguiendo las uniones) de los que ya tienen pase. */
    @Transactional(readOnly = true)
    public Set<Long> conPase() {
        return pases.listarConJugador().stream().map(p -> p.getJugador().principal().getId()).collect(Collectors.toSet());
    }

    public void dar(Jugador jugador, OrigenPase origen, Liga liga, Evento evento, String motivo) {
        pases.guardar(new PaseNacional(jugador.principal(), origen, liga, evento, motivo));
        log.info("Pase al Nacional para {}: {}", jugador.principal().getNombre(), motivo);
    }

    /** Cascada: el pase va al primero del orden que todavía no tenga. Null si todos tienen. */
    public Jugador darEnCascada(List<Jugador> enOrden, OrigenPase origen, Liga liga, Evento evento, String motivo) {
        Set<Long> tienen = conPase();
        Jugador elegido = enOrden.stream().map(Jugador::principal).filter(j -> !tienen.contains(j.getId())).findFirst().orElse(null);
        if (elegido != null) {
            dar(elegido, origen, liga, evento, motivo);
        }
        return elegido;
    }

    /** Al terminar un repechaje, su pase va al primero sin pase del orden final (el campeón, si no sacó otro). */
    public void alTerminar(Evento evento, List<Jugador> enOrden) {
        if (evento.getTipo() != TipoEvento.REPECHAJE) {
            return;
        }
        Liga liga = ligas.buscarPorRepechaje(evento.getId()).orElse(null);
        darEnCascada(enOrden, OrigenPase.REPECHAJE, liga, evento,
                "Repechaje de " + (liga == null ? evento.getNombre() : liga.getNombre()));
    }
}
