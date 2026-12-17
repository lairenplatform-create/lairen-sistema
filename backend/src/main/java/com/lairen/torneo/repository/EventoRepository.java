package com.lairen.torneo.repository;

import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class EventoRepository extends RepositorioBase<Evento> {

    public EventoRepository() {
        super(Evento.class);
    }

    /** Un evento con tienda, semana y quién la cargó, para devolverla en la API. */
    /**
     * El evento bloqueado hasta que termine la transacción: dos jugadores que se anotan al mismo tiempo
     * en el último lugar no pueden quedar los dos adentro.
     */
    public Optional<Evento> bloquear(Long id) {
        return Optional.ofNullable(em.find(Evento.class, id, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE));
    }

    public Optional<Evento> buscarConDetalle(Long id) {
        return primero(em.createQuery("""
                        from Evento f
                        join fetch f.tienda
                        left join fetch f.semana
                        left join fetch f.cargadaPor
                        where f.id = :id""", Evento.class)
                .setParameter("id", id));
    }

    /** Las fechas de liga del Torneo Entretienda en orden cronológico (semana, día, alta), con tienda y semana. */
    /** B16: las fechas de una liga, de la primera a la última. */
    public List<Evento> listarFechasDe(Long ligaId) {
        return em.createQuery("from Evento f where f.liga.id = :ligaId order by f.inicio nulls last, f.id", Evento.class)
                .setParameter("ligaId", ligaId)
                .getResultList();
    }

    public List<Evento> listarDeLaLiga() {
        return em.createQuery("""
                        from Evento f
                        join fetch f.tienda
                        join fetch f.semana s
                        order by s.numero, f.dia nulls last, f.id""", Evento.class)
                .getResultList();
    }

    /** Los torneos y especiales (sin semana), del más reciente al más viejo, con su tienda. */
    public List<Evento> listarFueraDeLaLiga() {
        return em.createQuery("""
                        from Evento f
                        join fetch f.tienda
                        where f.semana is null
                        order by f.inicio desc, f.id desc""", Evento.class)
                .getResultList();
    }

    /** Eventos de una tienda, de la más reciente a la más vieja, listas para la API (con semana y quién la cargó). */
    public List<Evento> listarDeTienda(Long tiendaId) {
        return em.createQuery("""
                        from Evento f
                        join fetch f.tienda t
                        left join fetch f.semana s
                        left join fetch f.cargadaPor
                        where t.id = :tiendaId
                        order by s.numero desc nulls first, f.dia desc nulls first, f.id desc""", Evento.class)
                .setParameter("tiendaId", tiendaId)
                .getResultList();
    }

    public List<Evento> listarPorSemana(Long semanaId) {
        return em.createQuery("""
                        from Evento f
                        join fetch f.tienda
                        where f.semana.id = :semanaId
                        order by f.tienda.id""", Evento.class)
                .setParameter("semanaId", semanaId)
                .getResultList();
    }
}
