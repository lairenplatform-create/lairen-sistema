package com.lairen.torneo.repository;

import com.lairen.torneo.entity.PremioEvento;
import java.util.List;
import org.springframework.stereotype.Repository;

@Repository
public class PremioEventoRepository extends RepositorioBase<PremioEvento> {

    public PremioEventoRepository() {
        super(PremioEvento.class);
    }

    /** Premios de un evento: los de la tienda y después los del juez, cada lista de mejor a peor. */
    public List<PremioEvento> listarPorEvento(Long eventoId) {
        return em.createQuery("from PremioEvento p left join fetch p.jugador where p.evento.id = :eventoId"
                        + " order by case when p.cargadoPor is null then 0 else 1 end, p.orden", PremioEvento.class)
                .setParameter("eventoId", eventoId)
                .getResultList();
    }

    /** Los de la tienda; los del juez quedan (B12). */
    public int borrarDeLaTienda(Long eventoId) {
        return em.createQuery("delete from PremioEvento p where p.evento.id = :eventoId and p.cargadoPor is null")
                .setParameter("eventoId", eventoId)
                .executeUpdate();
    }
}
