package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class JugadorRepository extends RepositorioBase<Jugador> {

    public JugadorRepository() {
        super(Jugador.class);
    }

    /** Todas las cuentas unidas a otra (merge), con su principal ya cargado, ordenadas por nombre. */
    public List<Jugador> listarUnidos() {
        return em.createQuery("from Jugador j join fetch j.unidoA where j.unidoA is not null order by lower(j.nombre)",
                        Jugador.class)
                .getResultList();
    }

    /** Los que tienen eso (ya sin tildes) en el nombre, sin los unidos a otro. */
    public List<Jugador> buscarPorNombre(String buscado) {
        return em.createQuery("from Jugador j where j.unidoA is null and locate(:buscado, " + sinTildes("j.nombre") + ") > 0", Jugador.class)
                .setParameter("buscado", buscado)
                .getResultList();
    }

    /** Los que hacen falta para armar una tabla con esos eventos: los que jugaron, los que tienen un ajuste y todas las uniones. */
    public List<Jugador> listarParaTabla(Collection<Long> eventoIds) {
        return em.createQuery("""
                        from Jugador j where j.unidoA is not null
                          or exists (select 1 from Jugador u where u.unidoA = j)
                          or exists (select 1 from AjusteLiga a where a.jugador = j)
                          or exists (select 1 from ResultadoEvento r where r.jugador = j and r.evento.id in :eventoIds)
                          or exists (select 1 from Partido p where (p.jugadorA = j or p.jugadorB = j) and p.evento.id in :eventoIds)""", Jugador.class)
                .setParameter("eventoIds", eventoIds)
                .getResultList();
    }

    /**
     * Un evento que jugaron (o en la que están anotados) jugadores de los dos grupos, con su tienda.
     * Si hay una, no pueden ser la misma persona (B5).
     */
    public Optional<Evento> eventoEnComun(Collection<Long> unos, Collection<Long> otros) {
        return em.createQuery("""
                        select f from Evento f join fetch f.tienda
                        where (exists (select 1 from ResultadoEvento r where r.evento = f and r.jugador.id in :unos)
                               or exists (select 1 from Inscripcion i where i.evento = f and i.jugador.id in :unos))
                          and (exists (select 1 from ResultadoEvento r where r.evento = f and r.jugador.id in :otros)
                               or exists (select 1 from Inscripcion i where i.evento = f and i.jugador.id in :otros))
                        order by f.dia""", Evento.class)
                .setParameter("unos", unos)
                .setParameter("otros", otros)
                .setMaxResults(1)
                .getResultStream().findFirst();
    }

    /** Los que jugaron algo, no están unidos a nadie y no son de ninguna cuenta, por nombre. */
    public List<Jugador> listarSinCuenta() {
        return em.createQuery("""
                        from Jugador j where j.unidoA is null
                          and not exists (select 1 from Usuario c where c.jugador = j)
                          and not exists (select 1 from Jugador u join Usuario c on c.jugador = u where u.unidoA = j)
                          and exists (select 1 from ResultadoEvento r where r.jugador = j)
                        order by lower(j.nombre), j.id""", Jugador.class)
                .getResultList();
    }

    /** Jugadores que están unidos a este (merge). */
    public List<Jugador> listarUnidosA(Long jugadorId) {
        return em.createQuery("from Jugador j where j.unidoA.id = :id order by j.id", Jugador.class)
                .setParameter("id", jugadorId)
                .getResultList();
    }

    /**
     * Borra los jugadores que ya no aparecen en ningún resultado ni partido (por ejemplo, porque se
     * borró la única evento que jugaron). No toca a los que participan de un merge (unidos a otro, o
     * con cuentas unidas a ellos) ni a los que son de una cuenta de jugador: así, si el evento se vuelve
     * a cargar, la unión sigue en pie.
     *
     * @return cuántos se borraron
     */
    public int borrarSinResultados() {
        return em.createQuery("""
                        delete from Jugador j
                        where j.unidoA is null
                          and not exists (select 1 from Jugador u where u.unidoA = j)
                          and not exists (select 1 from Usuario c where c.jugador = j)
                          and not exists (select 1 from Inscripcion i where i.jugador = j)
                          and not exists (select 1 from ResultadoEvento r where r.jugador = j)
                          and not exists (select 1 from Partido p
                                          where p.jugadorA = j or p.jugadorB = j or p.ganador = j)""")
                .executeUpdate();
    }
}
