package com.lairen.torneo.repository;

import com.lairen.torneo.entity.CodigoCuenta;
import com.lairen.torneo.entity.TipoCodigo;
import java.time.Instant;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class CodigoCuentaRepository extends RepositorioBase<CodigoCuenta> {

    public CodigoCuentaRepository() {
        super(CodigoCuenta.class);
    }

    /** El código con su usuario. */
    public Optional<CodigoCuenta> buscarPorHash(String hash, TipoCodigo tipo) {
        return primero(em.createQuery("""
                        from CodigoCuenta c join fetch c.usuario
                        where c.hash = :hash and c.tipo = :tipo""", CodigoCuenta.class)
                .setParameter("hash", hash)
                .setParameter("tipo", tipo));
    }

    /** Anula los códigos de ese tipo del usuario (al usar uno o al pedir otro). */
    public int borrarDe(Long usuarioId, TipoCodigo tipo) {
        return em.createQuery("delete from CodigoCuenta c where c.usuario.id = :usuario and c.tipo = :tipo")
                .setParameter("usuario", usuarioId)
                .setParameter("tipo", tipo)
                .executeUpdate();
    }

    public int borrarVencidos(Instant ahora) {
        return em.createQuery("delete from CodigoCuenta c where c.venceEn <= :ahora")
                .setParameter("ahora", ahora)
                .executeUpdate();
    }
}
