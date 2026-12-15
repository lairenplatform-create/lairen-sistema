package com.lairen.torneo.repository;

import com.lairen.torneo.entity.InvitacionTienda;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class InvitacionTiendaRepository extends RepositorioBase<InvitacionTienda> {

    /** La invitación con su tienda, la persona invitada y quién la invitó. */
    private static final String CON_DATOS = """
            from InvitacionTienda i join fetch i.tienda t join fetch i.usuario u left join fetch i.invitadoPor
            """;

    public InvitacionTiendaRepository() {
        super(InvitacionTienda.class);
    }

    public Optional<InvitacionTienda> buscarConDatos(Long id) {
        return primero(em.createQuery(CON_DATOS + "where i.id = :id", InvitacionTienda.class)
                .setParameter("id", id));
    }

    /** La invitación pendiente de esa persona a esa tienda, si hay. */
    public Optional<InvitacionTienda> buscar(Long tiendaId, Long usuarioId) {
        return primero(em.createQuery("from InvitacionTienda i where i.tienda.id = :tienda and i.usuario.id = :usuario",
                        InvitacionTienda.class)
                .setParameter("tienda", tiendaId)
                .setParameter("usuario", usuarioId));
    }

    /** Las pendientes de una tienda, de la más vieja a la más nueva. */
    public List<InvitacionTienda> listarDeTienda(Long tiendaId) {
        return em.createQuery(CON_DATOS + "where t.id = :tienda order by i.creadoEn, i.id", InvitacionTienda.class)
                .setParameter("tienda", tiendaId)
                .getResultList();
    }

    /** Las que recibió una persona, de la más nueva a la más vieja. */
    public List<InvitacionTienda> listarDe(Long usuarioId) {
        return em.createQuery(CON_DATOS + "where u.id = :usuario order by i.creadoEn desc, i.id desc", InvitacionTienda.class)
                .setParameter("usuario", usuarioId)
                .getResultList();
    }

    /** Todas las pendientes, por tienda (para el admin). */
    public List<InvitacionTienda> listarTodasConDatos() {
        return em.createQuery(CON_DATOS + "order by t.id, i.creadoEn, i.id", InvitacionTienda.class).getResultList();
    }
}
