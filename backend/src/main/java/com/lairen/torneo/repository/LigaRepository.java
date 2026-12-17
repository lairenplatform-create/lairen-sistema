package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Liga;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class LigaRepository extends RepositorioBase<Liga> {

    public LigaRepository() {
        super(Liga.class);
    }

    public List<Liga> listarDeTienda(Long tiendaId) {
        return em.createQuery("from Liga l join fetch l.tienda where l.tienda.id = :tiendaId order by l.creadaEn desc, l.id desc", Liga.class)
                .setParameter("tiendaId", tiendaId)
                .getResultList();
    }

    public Optional<Liga> buscarConTienda(Long id) {
        return primero(em.createQuery("from Liga l join fetch l.tienda where l.id = :id", Liga.class).setParameter("id", id));
    }
}
