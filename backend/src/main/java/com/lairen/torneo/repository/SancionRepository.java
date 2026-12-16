package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Sancion;
import java.util.List;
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
}
