package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Temporada;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class TemporadaRepository extends RepositorioBase<Temporada> {

    public TemporadaRepository() {
        super(Temporada.class);
    }

    /** La más nueva primero. */
    public List<Temporada> listarTodos() {
        return em.createQuery("from Temporada t order by t.anio desc", Temporada.class).getResultList();
    }

    public Temporada abierta() {
        return em.createQuery("from Temporada t where t.cerradaEn is null", Temporada.class).getSingleResult();
    }

    /** La abierta, bloqueada para cerrarla sin carreras; vacío si otro pedido la acaba de cerrar. */
    public Optional<Temporada> bloquearAbierta() {
        return primero(em.createQuery("from Temporada t where t.cerradaEn is null", Temporada.class)
                .setLockMode(LockModeType.PESSIMISTIC_WRITE));
    }
}
