package com.lairen.torneo.repository;

import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.Tienda;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class TiendaRepository extends RepositorioBase<Tienda> {

    public TiendaRepository() {
        super(Tienda.class);
    }

    public Optional<Tienda> buscarPorRegla(ReglaEnum regla) {
        return primero(em.createQuery("from Tienda t where t.regla = :regla", Tienda.class)
                .setParameter("regla", regla));
    }

    /** Todas, por nombre (para el admin). */
    public List<Tienda> listarPorNombre() {
        return em.createQuery("from Tienda t order by lower(t.nombre)", Tienda.class).getResultList();
    }

    public boolean existeConNombre(String nombre) {
        return !em.createQuery("select t.id from Tienda t where lower(t.nombre) = lower(:nombre)", Long.class)
                .setParameter("nombre", nombre)
                .setMaxResults(1)
                .getResultList().isEmpty();
    }
}
