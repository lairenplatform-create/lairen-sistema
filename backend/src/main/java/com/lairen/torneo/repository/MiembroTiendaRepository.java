package com.lairen.torneo.repository;

import com.lairen.torneo.entity.MiembroTienda;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class MiembroTiendaRepository extends RepositorioBase<MiembroTienda> {

    public MiembroTiendaRepository() {
        super(MiembroTienda.class);
    }

    /** El lugar de una persona en el equipo de una tienda, con la tienda cargada. */
    public Optional<MiembroTienda> buscar(Long usuarioId, Long tiendaId) {
        return primero(em.createQuery("""
                        from MiembroTienda m join fetch m.tienda
                        where m.usuario.id = :usuario and m.tienda.id = :tienda""", MiembroTienda.class)
                .setParameter("usuario", usuarioId)
                .setParameter("tienda", tiendaId));
    }

    /** Los equipos de una persona, con sus tiendas. */
    public List<MiembroTienda> listarDe(Long usuarioId) {
        return em.createQuery("""
                        from MiembroTienda m join fetch m.tienda t
                        where m.usuario.id = :usuario
                        order by t.nombre""", MiembroTienda.class)
                .setParameter("usuario", usuarioId)
                .getResultList();
    }

    /** Todos los equipos, por tienda, rol y usuario, con la cuenta y la tienda (para el admin). */
    public List<MiembroTienda> listarTodosConDatos() {
        return em.createQuery("""
                        from MiembroTienda m join fetch m.tienda t join fetch m.usuario u
                        order by t.id, m.rol, lower(u.username)""", MiembroTienda.class)
                .getResultList();
    }
}
