package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Repository;

@Repository
public class PartidoRepository extends RepositorioBase<Partido> {

    public PartidoRepository() {
        super(Partido.class);
    }

    /** El partido bloqueado hasta que termine la transacción (dos celulares tocando vidas a la vez). */
    public java.util.Optional<Partido> bloquear(Long id) {
        Partido p = em.find(Partido.class, id);
        if (p != null) { // refresh: si ya estaba cargado, trae lo último que guardó el otro celular
            em.refresh(p, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
        }
        return java.util.Optional.ofNullable(p);
    }

    /** El último partido del jugador en un evento en curso (su mesa actual o la última que jugó). */
    public java.util.Optional<Partido> ultimoEnCurso(Long jugadorId) {
        return primero(em.createQuery("""
                        from Partido p
                        join fetch p.evento f join fetch f.tienda
                        join fetch p.jugadorA left join fetch p.jugadorB left join fetch p.ganador
                        left join fetch p.reportadoPor
                        where f.estado = com.lairen.torneo.entity.EstadoEvento.EN_CURSO
                          and (p.jugadorA.id = :jugador or p.jugadorB.id = :jugador)
                        order by f.id desc, p.ronda desc""", Partido.class)
                .setParameter("jugador", jugadorId)
                .setMaxResults(1));
    }

    /**
     * Lo que muestra "Mi partida": el último partido de esa cuenta en un evento en curso.
     *
     * @param yo   su jugador, o el principal si está unido a otro
     * @param mia  su inscripción; null si no está anotado
     */
    public record MiPartido(Partido partido, Jugador yo, Inscripcion mia, long rivalConCuenta, long sanciones) {
    }

    /** Todo en una sola consulta: cada jugador la pide cada 3 segundos mientras juega. */
    public java.util.Optional<MiPartido> miPartido(Long usuarioId) {
        return em.createQuery("""
                        select p, yo, mia,
                               (select count(c) from Usuario c where c.jugador.id <> yo.id
                                  and (c.jugador.id = p.jugadorA.id or c.jugador.id = p.jugadorB.id)),
                               (select count(s) from Sancion s where s.inscripcion.id = mia.id)
                        from Usuario u join u.jugador j join Jugador yo on yo.id = coalesce(j.unidoA.id, j.id)
                        join Partido p on p.jugadorA.id = yo.id or p.jugadorB.id = yo.id
                        join fetch p.evento f join fetch f.tienda
                        join fetch p.jugadorA left join fetch p.jugadorB left join fetch p.ganador
                        left join fetch p.reportadoPor
                        left join Inscripcion mia on mia.evento.id = f.id and mia.jugador.id = yo.id
                        where u.id = :usuario and f.estado = com.lairen.torneo.entity.EstadoEvento.EN_CURSO
                        order by f.id desc, p.ronda desc""", Object[].class)
                .setParameter("usuario", usuarioId)
                .setMaxResults(1).getResultList().stream().findFirst()
                .map(f -> new MiPartido((Partido) f[0], (Jugador) f[1], (Inscripcion) f[2], (Long) f[3], (Long) f[4]));
    }

    /** true si queda alguna mesa sin resultado. */
    public boolean hayEnJuego(Long eventoId) {
        return em.createQuery("select count(p) from Partido p where p.evento.id = :eventoId and p.enJuego", Long.class)
                .setParameter("eventoId", eventoId)
                .getSingleResult() > 0;
    }

    /** Partidos de un evento por ronda, con los jugadores ya cargados. */
    public List<Partido> listarPorEvento(Long eventoId) {
        return em.createQuery("""
                        from Partido p
                        join fetch p.jugadorA
                        left join fetch p.jugadorB
                        left join fetch p.ganador
                        where p.evento.id = :eventoId
                        order by p.ronda, p.id""", Partido.class)
                .setParameter("eventoId", eventoId)
                .getResultList();
    }

    /**
     * Todos los partidos en los que jugó alguna de estas cuentas (un jugador y las unidas a él),
     * con evento, tienda y jugadores ya cargados. Lo más reciente primero.
     */
    public List<Partido> listarDeJugadores(Collection<Long> jugadorIds) {
        if (jugadorIds.isEmpty()) {
            return List.of();
        }
        return em.createQuery("""
                        from Partido p
                        join fetch p.evento f
                        join fetch f.tienda
                        join fetch p.jugadorA a
                        left join fetch p.jugadorB b
                        left join fetch p.ganador
                        where a.id in :ids or b.id in :ids
                        order by f.dia desc nulls last, f.id desc, p.ronda desc, p.id""", Partido.class)
                .setParameter("ids", jugadorIds)
                .getResultList();
    }

    /** Partidos de varias eventos de una vez (para el cara a cara de las tablas). */
    public List<Partido> listarPorEventos(Collection<Long> eventoIds) {
        if (eventoIds.isEmpty()) {
            return List.of();
        }
        return em.createQuery("from Partido p where p.evento.id in :eventoIds", Partido.class)
                .setParameter("eventoIds", eventoIds)
                .getResultList();
    }

    /** La última ronda publicada de cada evento: "3", o "Cuartos" en el corte. */
    public Map<Long, String> rondaActual(Collection<Long> eventoIds) {
        return em.createQuery("""
                        select distinct p.evento.id, p.etiquetaRonda from Partido p
                        where p.evento.id in :ids and p.ronda = (select max(q.ronda) from Partido q where q.evento = p.evento)""", Object[].class)
                .setParameter("ids", eventoIds)
                .getResultStream().collect(Collectors.toMap(f -> (Long) f[0], f -> (String) f[1]));
    }

    /** Cada sincronización reemplaza los partidos del evento, sin acumular (RF-04). */
    public int borrarPorEvento(Long eventoId) {
        return em.createQuery("delete from Partido p where p.evento.id = :eventoId")
                .setParameter("eventoId", eventoId)
                .executeUpdate();
    }
}
