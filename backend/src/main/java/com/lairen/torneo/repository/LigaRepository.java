package com.lairen.torneo.repository;

import com.lairen.torneo.entity.EstadoPedido;
import com.lairen.torneo.entity.Liga;
import jakarta.persistence.LockModeType;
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

    public List<Liga> listarPorEstado(EstadoPedido estado) {
        return em.createQuery("from Liga l join fetch l.tienda where l.estado = :estado order by l.creadaEn, l.id", Liga.class)
                .setParameter("estado", estado)
                .getResultList();
    }

    public Optional<Liga> buscarConTienda(Long id) {
        return primero(em.createQuery("from Liga l join fetch l.tienda where l.id = :id", Liga.class).setParameter("id", id));
    }

    /** Bloqueada para cambiarla: dos pedidos a la vez no la cierran ni arman su repechaje dos veces. */
    public Optional<Liga> bloquear(Long id) {
        return Optional.ofNullable(em.find(Liga.class, id, LockModeType.PESSIMISTIC_WRITE));
    }

    /** B20: la liga cuyo repechaje es ese evento. */
    public Optional<Liga> buscarPorRepechaje(Long eventoId) {
        return primero(em.createQuery("from Liga l where l.repechaje.id = :eventoId", Liga.class).setParameter("eventoId", eventoId));
    }
}
