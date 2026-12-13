package com.lairen.torneo.repository;

import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Inscripcion;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class InscripcionRepository extends RepositorioBase<Inscripcion> {

    public InscripcionRepository() {
        super(Inscripcion.class);
    }

    /** Primero los anotados y después la espera, cada uno en orden de anotación. Con jugador y cuenta. */
    public List<Inscripcion> listarDeFecha(Long fechaId) {
        return em.createQuery("""
                        from Inscripcion i
                        join fetch i.jugador j left join fetch j.unidoA
                        left join fetch i.usuario
                        where i.fecha.id = :fecha
                        order by i.enEspera, i.creadaEn, i.id""", Inscripcion.class)
                .setParameter("fecha", fechaId)
                .getResultList();
    }

    public Optional<Inscripcion> buscar(Long fechaId, Long jugadorId) {
        return primero(em.createQuery("from Inscripcion i where i.fecha.id = :fecha and i.jugador.id = :jugador",
                        Inscripcion.class)
                .setParameter("fecha", fechaId)
                .setParameter("jugador", jugadorId));
    }

    public long contarAnotados(Long fechaId) {
        return em.createQuery("select count(i) from Inscripcion i where i.fecha.id = :fecha and i.enEspera = false",
                        Long.class)
                .setParameter("fecha", fechaId)
                .getSingleResult();
    }

    /** El primero de la lista de espera, con su cuenta (para avisarle por mail). */
    public Optional<Inscripcion> primeroEnEspera(Long fechaId) {
        return primero(em.createQuery("""
                        from Inscripcion i left join fetch i.usuario
                        where i.fecha.id = :fecha and i.enEspera = true
                        order by i.creadaEn, i.id""", Inscripcion.class)
                .setParameter("fecha", fechaId)
                .setMaxResults(1));
    }

    /** Las inscripciones de un jugador en fechas que todavía no terminaron, la más próxima primero. */
    public List<Inscripcion> listarVigentesDeJugador(Long jugadorId) {
        return em.createQuery("""
                        from Inscripcion i
                        join fetch i.fecha f join fetch f.tienda join fetch f.semana
                        where i.jugador.id = :jugador and f.estado in (:estados)
                        order by f.inicio, f.id""", Inscripcion.class)
                .setParameter("jugador", jugadorId)
                .setParameter("estados", List.of(EstadoFecha.PROXIMA, EstadoFecha.EN_CURSO))
                .getResultList();
    }
}
