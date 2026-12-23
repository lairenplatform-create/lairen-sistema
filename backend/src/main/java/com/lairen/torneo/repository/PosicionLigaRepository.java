package com.lairen.torneo.repository;

import com.lairen.torneo.entity.PosicionLiga;
import java.util.List;
import org.springframework.stereotype.Repository;

@Repository
public class PosicionLigaRepository extends RepositorioBase<PosicionLiga> {

    public PosicionLigaRepository() {
        super(PosicionLiga.class);
    }

    /** El nombre que quedó guardado de ese jugador en las tablas finales de las ligas. */
    public int renombrar(Long jugadorId, String nombre) {
        return em.createQuery("update PosicionLiga p set p.nombre = :nombre where p.jugadorId = :jugador")
                .setParameter("nombre", nombre)
                .setParameter("jugador", jugadorId)
                .executeUpdate();
    }

    public void borrarDeLiga(Long ligaId) {
        em.createQuery("delete from PosicionLiga p where p.liga.id = :ligaId").setParameter("ligaId", ligaId).executeUpdate();
    }

    public List<PosicionLiga> listarDeLiga(Long ligaId) {
        return em.createQuery("from PosicionLiga p where p.liga.id = :ligaId order by p.posicion, p.id", PosicionLiga.class)
                .setParameter("ligaId", ligaId)
                .getResultList();
    }
}
