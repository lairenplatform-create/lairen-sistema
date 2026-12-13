package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Emparejamiento;
import java.util.List;
import org.springframework.stereotype.Repository;

@Repository
public class EmparejamientoRepository extends RepositorioBase<Emparejamiento> {

    public EmparejamientoRepository() {
        super(Emparejamiento.class);
    }

    /** El borrador de la fecha, por mesa (el bye al final), con los jugadores. */
    public List<Emparejamiento> listarDeFecha(Long fechaId) {
        return em.createQuery("""
                        from Emparejamiento e join fetch e.jugadorA left join fetch e.jugadorB
                        where e.fecha.id = :fecha
                        order by e.mesa nulls last, e.id""", Emparejamiento.class)
                .setParameter("fecha", fechaId)
                .getResultList();
    }

    public int borrarDeFecha(Long fechaId) {
        return em.createQuery("delete from Emparejamiento e where e.fecha.id = :fecha")
                .setParameter("fecha", fechaId)
                .executeUpdate();
    }
}
