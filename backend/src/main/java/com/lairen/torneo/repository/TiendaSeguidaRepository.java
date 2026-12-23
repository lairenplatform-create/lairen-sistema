package com.lairen.torneo.repository;

import com.lairen.torneo.entity.TiendaSeguida;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class TiendaSeguidaRepository extends RepositorioBase<TiendaSeguida> {

    public TiendaSeguidaRepository() {
        super(TiendaSeguida.class);
    }

    public List<Long> idsDeTiendas(Long usuarioId) {
        return em.createQuery("select s.tienda.id from TiendaSeguida s where s.usuario.id = :usuarioId order by s.id", Long.class)
                .setParameter("usuarioId", usuarioId)
                .getResultList();
    }

    public int borrarDe(Long usuarioId) {
        return em.createQuery("delete from TiendaSeguida s where s.usuario.id = :usuarioId")
                .setParameter("usuarioId", usuarioId)
                .executeUpdate();
    }

    public Optional<TiendaSeguida> buscar(Long usuarioId, Long tiendaId) {
        return primero(em.createQuery("from TiendaSeguida s where s.usuario.id = :usuarioId and s.tienda.id = :tiendaId", TiendaSeguida.class)
                .setParameter("usuarioId", usuarioId)
                .setParameter("tiendaId", tiendaId));
    }
}
