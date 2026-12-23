package com.lairen.torneo.repository;

import com.lairen.torneo.entity.FotoDeUsuario;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class FotoDeUsuarioRepository extends RepositorioBase<FotoDeUsuario> {

    public FotoDeUsuarioRepository() {
        super(FotoDeUsuario.class);
    }

    public Optional<FotoDeUsuario> buscarDe(Long usuarioId) {
        return primero(em.createQuery("from FotoDeUsuario f where f.usuario.id = :usuario", FotoDeUsuario.class)
                .setParameter("usuario", usuarioId));
    }

    /** La de la cuenta de ese jugador de las tablas. */
    public Optional<FotoDeUsuario> buscarDeJugador(Long jugadorId) {
        return primero(em.createQuery("from FotoDeUsuario f where f.usuario.jugador.id = :jugador", FotoDeUsuario.class)
                .setParameter("jugador", jugadorId));
    }
}
