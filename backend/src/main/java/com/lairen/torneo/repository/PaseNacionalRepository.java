package com.lairen.torneo.repository;

import com.lairen.torneo.entity.DestinoPase;
import com.lairen.torneo.entity.PaseNacional;
import java.util.List;
import org.springframework.stereotype.Repository;

@Repository
public class PaseNacionalRepository extends RepositorioBase<PaseNacional> {

    public PaseNacionalRepository() {
        super(PaseNacional.class);
    }

    /** Todos, con su jugador (el más reciente primero; para saber quién ya tiene pase, siguiendo las uniones). */
    public List<PaseNacional> listarConJugador() {
        return em.createQuery("from PaseNacional p join fetch p.jugador order by p.creadoEn desc, p.id desc", PaseNacional.class).getResultList();
    }

    public List<PaseNacional> listarDeLiga(long ligaId) {
        return em.createQuery("from PaseNacional p where p.liga.id = :liga", PaseNacional.class)
                .setParameter("liga", ligaId).getResultList();
    }

    public List<PaseNacional> listarDeEvento(long eventoId) {
        return em.createQuery("from PaseNacional p join fetch p.jugador where p.evento.id = :evento", PaseNacional.class)
                .setParameter("evento", eventoId).getResultList();
    }

    /** B23: los de un destino en esa temporada, el más reciente primero. */
    public List<PaseNacional> listarDeTemporada(DestinoPase destino, int temporada) {
        return em.createQuery("""
                        from PaseNacional p join fetch p.jugador where p.destino = :destino and p.temporada = :temporada
                        order by p.creadoEn desc, p.id desc""", PaseNacional.class)
                .setParameter("destino", destino).setParameter("temporada", temporada).getResultList();
    }
}
