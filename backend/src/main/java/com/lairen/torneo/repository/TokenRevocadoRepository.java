package com.lairen.torneo.repository;

import com.lairen.torneo.entity.TokenRevocado;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.time.Instant;
import org.springframework.stereotype.Repository;

/** Tokens cerrados con "Salir" (no extiende RepositorioBase: su id es el jti, no un número). */
@Repository
public class TokenRevocadoRepository {

    @PersistenceContext
    private EntityManager em;

    public boolean estaRevocado(String jti) {
        return em.find(TokenRevocado.class, jti) != null;
    }

    public void revocar(String jti, Instant expiraEn) {
        if (!estaRevocado(jti)) {
            em.persist(new TokenRevocado(jti, expiraEn));
        }
    }

    /** Los vencidos ya los rechaza Spring por el evento: no hace falta seguir guardándolos. */
    public int borrarVencidos(Instant ahora) {
        return em.createQuery("delete from TokenRevocado t where t.expiraEn < :ahora")
                .setParameter("ahora", ahora)
                .executeUpdate();
    }
}
