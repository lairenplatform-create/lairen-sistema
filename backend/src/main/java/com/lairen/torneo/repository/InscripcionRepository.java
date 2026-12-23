package com.lairen.torneo.repository;

import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.TipoEvento;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.stereotype.Repository;

@Repository
public class InscripcionRepository extends RepositorioBase<Inscripcion> {

    public InscripcionRepository() {
        super(Inscripcion.class);
    }

    /** Primero los anotados y después la espera, cada uno en orden de anotación. Con jugador y cuenta. */
    public List<Inscripcion> listarDeEvento(Long eventoId) {
        return em.createQuery("""
                        from Inscripcion i
                        join fetch i.jugador j left join fetch j.unidoA
                        left join fetch i.usuario
                        where i.evento.id = :evento
                        order by i.enEspera, i.creadaEn, i.id""", Inscripcion.class)
                .setParameter("evento", eventoId)
                .getResultList();
    }

    /** B24: los que jugaron (presentes) los eventos ya empezados de un tipo, con su evento y su jugador. */
    public List<Inscripcion> listarJugadas(TipoEvento tipo) {
        return em.createQuery("""
                        from Inscripcion i join fetch i.evento e join fetch i.jugador
                        where e.tipo = :tipo and e.estado in (:jugados) and i.presente = true""", Inscripcion.class)
                .setParameter("tipo", tipo)
                .setParameter("jugados", List.of(EstadoEvento.EN_CURSO, EstadoEvento.TERMINADA))
                .getResultList();
    }

    public Optional<Inscripcion> buscar(Long eventoId, Long jugadorId) {
        return primero(em.createQuery("from Inscripcion i where i.evento.id = :evento and i.jugador.id = :jugador",
                        Inscripcion.class)
                .setParameter("evento", eventoId)
                .setParameter("jugador", jugadorId));
    }

    public long contarAnotados(Long eventoId) {
        return em.createQuery("select count(i) from Inscripcion i where i.evento.id = :evento and i.enEspera = false",
                        Long.class)
                .setParameter("evento", eventoId)
                .getSingleResult();
    }

    /** Cuántos tienen lugar (o esperan uno) en cada evento que no empezó (los que no tienen ninguno no aparecen). */
    public Map<Long, Long> contarDeProximos(boolean enEspera) {
        return em.createQuery("""
                        select i.evento.id, count(i) from Inscripcion i
                        where i.evento.estado = :estado and i.enEspera = :enEspera
                        group by i.evento.id""", Object[].class)
                .setParameter("estado", EstadoEvento.PROXIMA)
                .setParameter("enEspera", enEspera)
                .getResultStream()
                .collect(Collectors.toMap(f -> (Long) f[0], f -> (Long) f[1]));
    }

    /** El primero de la lista de espera, con su cuenta (para avisarle por mail). */
    public Optional<Inscripcion> primeroEnEspera(Long eventoId) {
        return primero(em.createQuery("""
                        from Inscripcion i left join fetch i.usuario
                        where i.evento.id = :evento and i.enEspera = true
                        order by i.creadaEn, i.id""", Inscripcion.class)
                .setParameter("evento", eventoId)
                .setMaxResults(1));
    }

    /** La última que se le cargó a un jugador, con su evento y su tienda. */
    public Optional<Inscripcion> ultimaDe(Long jugadorId) {
        return primero(em.createQuery("""
                        from Inscripcion i join fetch i.evento e join fetch e.tienda
                        where i.jugador.id = :jugador order by i.creadaEn desc, i.id desc""", Inscripcion.class)
                .setParameter("jugador", jugadorId)
                .setMaxResults(1));
    }

    /** Las inscripciones de un jugador en eventos que todavía no terminaron, la más próxima primero. */
    public List<Inscripcion> listarVigentesDeJugador(Long jugadorId) {
        return em.createQuery("""
                        from Inscripcion i
                        join fetch i.evento f join fetch f.tienda
                        where i.jugador.id = :jugador and f.estado in (:estados)
                        order by f.inicio, f.id""", Inscripcion.class)
                .setParameter("jugador", jugadorId)
                .setParameter("estados", List.of(EstadoEvento.PROXIMA, EstadoEvento.EN_CURSO))
                .getResultList();
    }
}
