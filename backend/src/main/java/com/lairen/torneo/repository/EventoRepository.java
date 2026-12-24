package com.lairen.torneo.repository;

import jakarta.persistence.TypedQuery;
import java.util.stream.IntStream;
import java.util.stream.Collectors;
import java.util.Collection;
import java.util.Arrays;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.TipoEvento;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class EventoRepository extends RepositorioBase<Evento> {

    public EventoRepository() {
        super(Evento.class);
    }

    /** Un evento con tienda y quién lo cargó, para devolverlo en la API. */
    /**
     * El evento bloqueado hasta que termine la transacción: dos jugadores que se anotan al mismo tiempo
     * en el último lugar no pueden quedar los dos adentro.
     */
    /** B23: el último terminado de un tipo (el Nacional anterior, para el perfil). */
    public Optional<Evento> ultimoTerminado(TipoEvento tipo) {
        return primero(em.createQuery("from Evento e where e.tipo = :tipo and e.estado = :terminada order by e.inicio desc, e.id desc",
                Evento.class).setParameter("tipo", tipo).setParameter("terminada", EstadoEvento.TERMINADA));
    }

    public Optional<Evento> bloquear(Long id) {
        return Optional.ofNullable(em.find(Evento.class, id, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE));
    }

    public Optional<Evento> buscarConDetalle(Long id) {
        return primero(em.createQuery("""
                        from Evento f
                        join fetch f.tienda
                        left join fetch f.cargadaPor
                        where f.id = :id""", Evento.class)
                .setParameter("id", id));
    }

    /** B16: las fechas de una liga, de la primera a la última. */
    public List<Evento> listarFechasDe(Long ligaId) {
        return em.createQuery("from Evento f where f.liga.id = :ligaId order by f.inicio nulls last, f.id", Evento.class)
                .setParameter("ligaId", ligaId)
                .getResultList();
    }

    /** B19: las fechas de esas ligas (las de un Entretienda), por día, con su tienda. */
    public List<Evento> listarFechasDeLigas(List<Long> ligaIds) {
        return em.createQuery("""
                        from Evento f
                        join fetch f.tienda
                        where f.liga.id in :ligaIds
                        order by f.dia nulls last, f.inicio nulls last, f.id""", Evento.class)
                .setParameter("ligaIds", ligaIds)
                .getResultList();
    }

    /** Los publicados, del más reciente al más viejo, con su tienda. Los filtros son opcionales. */
    public List<Evento> listarPublicados(Long tiendaId, Collection<EstadoEvento> estados) {
        return em.createQuery("""
                        from Evento f
                        join fetch f.tienda
                        where f.publicado = true and (:cualquiera = true or f.tienda.id = :tiendaId) and f.estado in :estados
                        order by f.inicio desc, f.id desc""", Evento.class)
                .setParameter("cualquiera", tiendaId == null)
                .setParameter("tiendaId", tiendaId == null ? 0L : tiendaId)
                .setParameter("estados", estados)
                .getResultList();
    }

    /** Los publicados que no empezaron, primero los de esas tiendas y después el más cercano. */
    public List<Evento> listarProximos(int maximo, String provincia, Collection<Long> primero) {
        return em.createQuery("""
                        from Evento f
                        join fetch f.tienda t
                        where f.publicado = true and f.estado = PROXIMA and (:cualquiera = true or t.provincia = :provincia)
                        order by case when t.id in :primero then 0 else 1 end, f.inicio nulls last, f.id""", Evento.class)
                .setParameter("cualquiera", provincia == null || provincia.isBlank())
                .setParameter("provincia", provincia == null ? "" : provincia)
                .setParameter("primero", primero)
                .setMaxResults(maximo)
                .getResultList();
    }

    /** Los publicados que tienen todas esas palabras (ya sin tildes) en su nombre, su tienda o su tipo. */
    public List<Evento> buscarPublicados(List<String> palabras, int maximo) {
        String tipo = Arrays.stream(TipoEvento.values()).map(t -> "when " + t.name() + " then '" + t.texto() + "'")
                .collect(Collectors.joining(" ", "case f.tipo ", " end"));
        String texto = sinTildes("concat(f.nombre, ' ', f.tienda.nombre, ' ', " + tipo + ")");
        String todas = IntStream.range(0, palabras.size()).mapToObj(i -> " and locate(:p" + i + ", " + texto + ") > 0")
                .collect(Collectors.joining());
        TypedQuery<Evento> consulta = em.createQuery("from Evento f join fetch f.tienda where f.publicado = true" + todas
                + " order by f.inicio desc, f.id desc", Evento.class);
        for (int i = 0; i < palabras.size(); i++) {
            consulta.setParameter("p" + i, palabras.get(i));
        }
        return consulta.setMaxResults(maximo).getResultList();
    }

    /** Los que no terminaron, de todas las tiendas y también sin publicar, por fecha (para el admin). */
    public List<Evento> listarSinTerminar() {
        return em.createQuery("""
                        from Evento f
                        join fetch f.tienda
                        left join fetch f.cargadaPor
                        where f.estado <> TERMINADA
                        order by f.inicio nulls first, f.id""", Evento.class)
                .getResultList();
    }

    /** Los que le faltan arbitrar: los de las tiendas donde es juez, si no los llevan otros, y los que le asignó el admin. */
    public List<Evento> listarParaArbitrar(Long usuarioId) {
        return em.createQuery("""
                        from Evento f
                        join fetch f.tienda t
                        left join fetch f.cargadaPor
                        where f.publicado and f.estado <> TERMINADA and (
                            exists (from JuezEvento j where j.evento = f and j.usuario.id = :usuarioId and j.aceptado)
                            or (exists (from MiembroTienda m where m.tienda = t and m.usuario.id = :usuarioId and m.rol = JUEZ and not t.pausada)
                                and not exists (from JuezEvento j where j.evento = f and j.aceptado)))
                        order by f.inicio, f.id""", Evento.class)
                .setParameter("usuarioId", usuarioId)
                .getResultList();
    }

    /** Eventos de una tienda, del más reciente al más viejo, listos para la API (con quién lo cargó). */
    public List<Evento> listarDeTienda(Long tiendaId, Collection<EstadoEvento> estados) {
        return em.createQuery("""
                        from Evento f
                        join fetch f.tienda t
                        left join fetch f.cargadaPor
                        where t.id = :tiendaId and f.estado in :estados
                        order by f.dia desc nulls first, f.id desc""", Evento.class)
                .setParameter("estados", estados)
                .setParameter("tiendaId", tiendaId)
                .getResultList();
    }


    /** B21: terminados que dan pases y todavía no se confirmaron. */
    public List<Evento> listarPasesSinConfirmar() {
        return em.createQuery("""
                        from Evento e join fetch e.tienda
                        where e.estado = :terminada and e.pasesDestino is not null and e.pasesConfirmados = false
                        order by e.inicio, e.id""", Evento.class)
                .setParameter("terminada", EstadoEvento.TERMINADA)
                .getResultList();
    }
}
