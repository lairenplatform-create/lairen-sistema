package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Entretienda;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class EntretiendaRepository extends RepositorioBase<Entretienda> {

    public EntretiendaRepository() {
        super(Entretienda.class);
    }

    /** Del más nuevo al más viejo: el primero es el que muestra el inicio. */
    public List<Entretienda> listarTodos() {
        return em.createQuery("from Entretienda e order by e.creadoEn desc, e.id desc", Entretienda.class).getResultList();
    }

    public Optional<Entretienda> ultimo() {
        return primero(em.createQuery("from Entretienda e order by e.creadoEn desc, e.id desc", Entretienda.class));
    }
}
