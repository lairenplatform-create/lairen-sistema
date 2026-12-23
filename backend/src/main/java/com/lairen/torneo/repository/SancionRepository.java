package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Sancion;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Repository;

@Repository
public class SancionRepository extends RepositorioBase<Sancion> {

    public SancionRepository() {
        super(Sancion.class);
    }

    /** Las sanciones de un evento, de la primera a la última. */
    public List<Sancion> listarPorEvento(Long eventoId) {
        return em.createQuery("from Sancion s join fetch s.inscripcion i join fetch i.jugador where s.evento.id = :eventoId order by s.id",
                        Sancion.class)
                .setParameter("eventoId", eventoId)
                .getResultList();
    }

    /** Las de esos jugadores en cualquier evento, la más nueva primero. */
    public List<Sancion> listarDeJugadores(Collection<Long> jugadorIds) {
        return em.createQuery("from Sancion s join fetch s.evento where s.inscripcion.jugador.id in :ids order by s.id desc", Sancion.class)
                .setParameter("ids", jugadorIds)
                .getResultList();
    }

    /** Cuántas tiene cada jugador (los que tienen). */
    public Map<Long, Long> contarPorJugador() {
        return em.createQuery("select s.inscripcion.jugador.id, count(s) from Sancion s group by s.inscripcion.jugador.id", Object[].class)
                .getResultStream().collect(Collectors.toMap(f -> (Long) f[0], f -> (Long) f[1]));
    }
}
