package com.lairen.torneo.repository;

import com.lairen.torneo.entity.PedidoHistorial;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class PedidoHistorialRepository extends RepositorioBase<PedidoHistorial> {

    private static final String COMPLETO = "from PedidoHistorial p join fetch p.usuario u join fetch p.jugador ";

    public PedidoHistorialRepository() {
        super(PedidoHistorial.class);
    }

    public Optional<PedidoHistorial> buscarDe(Long usuarioId) {
        return primero(em.createQuery(COMPLETO + "where u.id = :id", PedidoHistorial.class).setParameter("id", usuarioId));
    }

    /** Del más viejo al más nuevo. */
    public List<PedidoHistorial> listarPorAntiguedad() {
        return em.createQuery(COMPLETO + "order by p.creadoEn, p.id", PedidoHistorial.class).getResultList();
    }

    /** El pedido de esa cuenta para sumar ese jugador, que ya se sumó. */
    public void borrarResuelto(Long jugadorId, Long jugadorDeLaCuenta) {
        em.createQuery("""
                        delete from PedidoHistorial p where p.jugador.id = :jugador
                          and p.usuario.id in (select u.id from Usuario u where u.jugador.id = :cuenta)""")
                .setParameter("jugador", jugadorId)
                .setParameter("cuenta", jugadorDeLaCuenta)
                .executeUpdate();
    }
}
