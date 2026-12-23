package com.lairen.torneo.repository;

import com.lairen.torneo.entity.ResultadoEvento;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Repository;

@Repository
public class ResultadoEventoRepository extends RepositorioBase<ResultadoEvento> {

    public ResultadoEventoRepository() {
        super(ResultadoEvento.class);
    }

    /** Standing de un evento, con el jugador ya cargado. */
    public List<ResultadoEvento> listarPorEvento(Long eventoId) {
        return em.createQuery("""
                        from ResultadoEvento r
                        join fetch r.jugador
                        where r.evento.id = :eventoId
                        order by r.posicion""", ResultadoEvento.class)
                .setParameter("eventoId", eventoId)
                .getResultList();
    }

    /** Resultados de varias eventos de una vez (para armar las tablas). */
    public List<ResultadoEvento> listarPorEventos(Collection<Long> eventoIds) {
        if (eventoIds.isEmpty()) {
            return List.of();
        }
        return em.createQuery("from ResultadoEvento r where r.evento.id in :eventoIds", ResultadoEvento.class)
                .setParameter("eventoIds", eventoIds)
                .getResultList();
    }

    /** Lo que jugaron estas cuentas en torneos y especiales (fuera de la liga), con evento y tienda. */
    public List<ResultadoEvento> listarDeJugadores(Collection<Long> jugadorIds) {
        return em.createQuery("""
                        from ResultadoEvento r join fetch r.evento f join fetch f.tienda
                        where r.jugador.id in :ids""", ResultadoEvento.class)
                .setParameter("ids", jugadorIds)
                .getResultList();
    }

    /** Cuántos jugaron cada uno de esos eventos. */
    public Map<Long, Integer> contarPorEvento(Collection<Long> eventoIds) {
        return em.createQuery("select r.evento.id, count(r) from ResultadoEvento r where r.evento.id in :ids group by r.evento.id", Object[].class)
                .setParameter("ids", eventoIds)
                .getResultStream().collect(Collectors.toMap(f -> (Long) f[0], f -> ((Long) f[1]).intValue()));
    }

    /** El nombre del que ganó cada uno de esos eventos. */
    public Map<Long, String> campeones(Collection<Long> eventoIds) {
        return em.createQuery("select r.evento.id, r.jugador.nombre from ResultadoEvento r where r.posicion = 1 and r.evento.id in :ids", Object[].class)
                .setParameter("ids", eventoIds)
                .getResultStream().collect(Collectors.toMap(f -> (Long) f[0], f -> (String) f[1]));
    }

    /** Cada sincronización reemplaza los resultados del evento, sin acumular (RF-04). */
    public int borrarPorEvento(Long eventoId) {
        return em.createQuery("delete from ResultadoEvento r where r.evento.id = :eventoId")
                .setParameter("eventoId", eventoId)
                .executeUpdate();
    }
}
