package com.lairen.torneo.repository;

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

    /** B23: los que cuentan para el Nacional de esa temporada, el más reciente primero. */
    public List<PaseNacional> listarDeTemporada(int temporada) {
        return em.createQuery("""
                        from PaseNacional p join fetch p.jugador where p.temporada = :temporada
                        order by p.creadoEn desc, p.id desc""", PaseNacional.class)
                .setParameter("temporada", temporada).getResultList();
    }
}
