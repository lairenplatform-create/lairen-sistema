package com.lairen.torneo.repository;

import com.lairen.torneo.entity.PosicionLiga;
import java.util.List;
import org.springframework.stereotype.Repository;

@Repository
public class PosicionLigaRepository extends RepositorioBase<PosicionLiga> {

    public PosicionLigaRepository() {
        super(PosicionLiga.class);
    }

    public List<PosicionLiga> listarDeLiga(Long ligaId) {
        return em.createQuery("from PosicionLiga p where p.liga.id = :ligaId order by p.posicion, p.id", PosicionLiga.class)
                .setParameter("ligaId", ligaId)
                .getResultList();
    }
}
