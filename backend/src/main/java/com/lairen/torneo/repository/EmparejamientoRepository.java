package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Emparejamiento;
import java.util.List;
import org.springframework.stereotype.Repository;

@Repository
public class EmparejamientoRepository extends RepositorioBase<Emparejamiento> {

    public EmparejamientoRepository() {
        super(Emparejamiento.class);
    }

    /** El borrador del evento, por mesa (el bye al final), con los jugadores. */
    public List<Emparejamiento> listarDeEvento(Long eventoId) {
        return em.createQuery("""
                        from Emparejamiento e join fetch e.jugadorA left join fetch e.jugadorB
                        where e.evento.id = :evento
                        order by e.mesa nulls last, e.id""", Emparejamiento.class)
                .setParameter("evento", eventoId)
                .getResultList();
    }

    public int borrarDeEvento(Long eventoId) {
        return em.createQuery("delete from Emparejamiento e where e.evento.id = :evento")
                .setParameter("evento", eventoId)
                .executeUpdate();
    }
}
