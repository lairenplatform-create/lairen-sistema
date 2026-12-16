package com.lairen.torneo.repository;

import com.lairen.torneo.entity.PremioEvento;
import java.util.List;
import org.springframework.stereotype.Repository;

@Repository
public class PremioEventoRepository extends RepositorioBase<PremioEvento> {

    public PremioEventoRepository() {
        super(PremioEvento.class);
    }

    /** Premios de un evento, de mejor a peor (como los ordenó la tienda). */
    public List<PremioEvento> listarPorEvento(Long eventoId) {
        return em.createQuery("from PremioEvento p where p.evento.id = :eventoId order by p.orden", PremioEvento.class)
                .setParameter("eventoId", eventoId)
                .getResultList();
    }

    public int borrarPorEvento(Long eventoId) {
        return em.createQuery("delete from PremioEvento p where p.evento.id = :eventoId")
                .setParameter("eventoId", eventoId)
                .executeUpdate();
    }
}
