package com.lairen.torneo.repository;

import com.lairen.torneo.entity.AjusteLiga;
import java.util.List;
import org.springframework.stereotype.Repository;

@Repository
public class AjusteLigaRepository extends RepositorioBase<AjusteLiga> {

    public AjusteLigaRepository() {
        super(AjusteLiga.class);
    }

    public List<AjusteLiga> listarDeLiga(Long ligaId) {
        return em.createQuery("from AjusteLiga a join fetch a.jugador where a.liga.id = :ligaId order by a.id", AjusteLiga.class)
                .setParameter("ligaId", ligaId)
                .getResultList();
    }
}
