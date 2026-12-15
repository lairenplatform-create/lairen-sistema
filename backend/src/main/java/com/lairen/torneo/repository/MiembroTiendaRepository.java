package com.lairen.torneo.repository;

import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.RolTienda;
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

    /** Un lugar en un equipo, con la persona y la tienda. */
    public Optional<MiembroTienda> buscarConDatos(Long id) {
        return primero(em.createQuery("""
                        from MiembroTienda m join fetch m.tienda join fetch m.usuario
                        where m.id = :id""", MiembroTienda.class)
                .setParameter("id", id));
    }

    /** El equipo de una tienda, por usuario (el orden por rol lo da el servicio: en la base es alfabético). */
    public List<MiembroTienda> listarDeTienda(Long tiendaId) {
        return em.createQuery("""
                        from MiembroTienda m join fetch m.usuario u
                        where m.tienda.id = :tienda
                        order by lower(u.username)""", MiembroTienda.class)
                .setParameter("tienda", tiendaId)
                .getResultList();
    }

    public long contarConRol(Long tiendaId, RolTienda rol) {
        return em.createQuery("select count(m) from MiembroTienda m where m.tienda.id = :tienda and m.rol = :rol",
                        Long.class)
                .setParameter("tienda", tiendaId)
                .setParameter("rol", rol)
                .getSingleResult();
    }
}
