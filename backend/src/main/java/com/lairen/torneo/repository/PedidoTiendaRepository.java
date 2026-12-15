package com.lairen.torneo.repository;

import com.lairen.torneo.entity.EstadoPedido;
import com.lairen.torneo.entity.PedidoTienda;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class PedidoTiendaRepository extends RepositorioBase<PedidoTienda> {

    private static final String CON_USUARIO = "from PedidoTienda p join fetch p.usuario u ";

    public PedidoTiendaRepository() {
        super(PedidoTienda.class);
    }

    public Optional<PedidoTienda> buscarConUsuario(Long id) {
        return primero(em.createQuery(CON_USUARIO + "where p.id = :id", PedidoTienda.class).setParameter("id", id));
    }

    /** El último pedido de esa persona (el abierto, si tiene uno). */
    public Optional<PedidoTienda> ultimoDe(Long usuarioId) {
        return primero(em.createQuery(CON_USUARIO + """
                        where u.id = :usuario
                        order by case when p.estado = :aprobado then 1 else 0 end, p.creadoEn desc, p.id desc
                        """, PedidoTienda.class)
                .setParameter("usuario", usuarioId)
                .setParameter("aprobado", EstadoPedido.APROBADO));
    }

    /** El que todavía no se aprobó (esperando al admin, o rechazado para corregir). */
    public Optional<PedidoTienda> abiertoDe(Long usuarioId) {
        return primero(em.createQuery(CON_USUARIO + "where u.id = :usuario and p.estado <> :aprobado", PedidoTienda.class)
                .setParameter("usuario", usuarioId)
                .setParameter("aprobado", EstadoPedido.APROBADO));
    }

    /** Los sin aprobar, para el admin: primero los que esperan, del más viejo al más nuevo. */
    public List<PedidoTienda> listarAbiertos() {
        return em.createQuery(CON_USUARIO + """
                        where p.estado <> :aprobado
                        order by case when p.estado = :pendiente then 0 else 1 end, p.cambiadoEn, p.id
                        """, PedidoTienda.class)
                .setParameter("aprobado", EstadoPedido.APROBADO)
                .setParameter("pendiente", EstadoPedido.PENDIENTE)
                .getResultList();
    }

    /** Si otra persona ya pidió una tienda con ese nombre y no se resolvió (sin importar mayúsculas). */
    public boolean nombreEnOtroPedido(String nombre, Long usuarioId) {
        return !em.createQuery("""
                        select p.id from PedidoTienda p
                        where lower(p.nombre) = lower(:nombre) and p.estado = :pendiente and p.usuario.id <> :usuario
                        """, Long.class)
                .setParameter("nombre", nombre)
                .setParameter("pendiente", EstadoPedido.PENDIENTE)
                .setParameter("usuario", usuarioId)
                .setMaxResults(1)
                .getResultList().isEmpty();
    }
}
