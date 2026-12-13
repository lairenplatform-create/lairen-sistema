package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Jugador;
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

    /** Jugadores que están unidos a este (merge). */
    public List<Jugador> listarUnidosA(Long jugadorId) {
        return em.createQuery("from Jugador j where j.unidoA.id = :id order by j.id", Jugador.class)
                .setParameter("id", jugadorId)
                .getResultList();
    }

    /**
     * Borra los jugadores que ya no aparecen en ningún resultado ni partido (por ejemplo, porque se
     * borró la única fecha que jugaron). No toca a los que participan de un merge (unidos a otro, o
     * con cuentas unidas a ellos) ni a los que son de una cuenta de jugador: así, si la fecha se vuelve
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
                          and not exists (select 1 from ResultadoFecha r where r.jugador = j)
                          and not exists (select 1 from Partido p
                                          where p.jugadorA = j or p.jugadorB = j or p.ganador = j)""")
                .executeUpdate();
    }
}
