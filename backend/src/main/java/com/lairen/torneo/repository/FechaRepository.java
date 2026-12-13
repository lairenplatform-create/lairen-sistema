package com.lairen.torneo.repository;

import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class FechaRepository extends RepositorioBase<Fecha> {

    public FechaRepository() {
        super(Fecha.class);
    }

    /** Una fecha con tienda, semana y quién la cargó, para devolverla en la API. */
    /**
     * La fecha bloqueada hasta que termine la transacción: dos jugadores que se anotan al mismo tiempo
     * en el último lugar no pueden quedar los dos adentro.
     */
    public Optional<Fecha> bloquear(Long id) {
        return Optional.ofNullable(em.find(Fecha.class, id, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE));
    }

    public Optional<Fecha> buscarConDetalle(Long id) {
        return primero(em.createQuery("""
                        from Fecha f
                        join fetch f.tienda
                        join fetch f.semana
                        left join fetch f.cargadaPor
                        where f.id = :id""", Fecha.class)
                .setParameter("id", id));
    }

    public List<Fecha> listarPorEstado(EstadoFecha estado) {
        return em.createQuery("""
                        from Fecha f
                        join fetch f.tienda
                        join fetch f.semana
                        where f.estado = :estado
                        order by f.id""", Fecha.class)
                .setParameter("estado", estado)
                .getResultList();
    }

    /** Todas las fechas en orden cronológico (semana, día, alta), con tienda y semana cargadas. */
    public List<Fecha> listarTodasEnOrden() {
        return em.createQuery("""
                        from Fecha f
                        join fetch f.tienda
                        join fetch f.semana s
                        order by s.numero, f.dia nulls last, f.id""", Fecha.class)
                .getResultList();
    }

    /** Fechas de una tienda, de la más reciente a la más vieja, listas para la API (con semana y quién la cargó). */
    public List<Fecha> listarDeTienda(Long tiendaId) {
        return em.createQuery("""
                        from Fecha f
                        join fetch f.tienda t
                        join fetch f.semana s
                        left join fetch f.cargadaPor
                        where t.id = :tiendaId
                        order by s.numero desc, f.dia desc nulls first, f.id desc""", Fecha.class)
                .setParameter("tiendaId", tiendaId)
                .getResultList();
    }

    public List<Fecha> listarPorSemana(Long semanaId) {
        return em.createQuery("""
                        from Fecha f
                        join fetch f.tienda
                        where f.semana.id = :semanaId
                        order by f.tienda.id""", Fecha.class)
                .setParameter("semanaId", semanaId)
                .getResultList();
    }
}
