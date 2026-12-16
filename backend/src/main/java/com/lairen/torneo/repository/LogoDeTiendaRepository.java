package com.lairen.torneo.repository;

import com.lairen.torneo.entity.LogoDeTienda;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class LogoDeTiendaRepository extends RepositorioBase<LogoDeTienda> {

    public LogoDeTiendaRepository() {
        super(LogoDeTienda.class);
    }

    public Optional<LogoDeTienda> buscarDe(Long tiendaId) {
        return primero(em.createQuery("from LogoDeTienda l where l.tienda.id = :tienda", LogoDeTienda.class)
                .setParameter("tienda", tiendaId));
    }
}
