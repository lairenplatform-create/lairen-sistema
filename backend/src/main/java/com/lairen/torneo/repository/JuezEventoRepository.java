package com.lairen.torneo.repository;

import com.lairen.torneo.entity.JuezEvento;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class JuezEventoRepository extends RepositorioBase<JuezEvento> {

    public JuezEventoRepository() {
        super(JuezEvento.class);
    }

    public List<JuezEvento> listarDeEvento(Long eventoId) {
        return em.createQuery("from JuezEvento j join fetch j.usuario where j.evento.id = :eventoId order by j.id", JuezEvento.class)
                .setParameter("eventoId", eventoId)
                .getResultList();
    }

    /** Los jueces de esos eventos. */
    public List<JuezEvento> listarDeEventos(List<Long> eventoIds) {
        return em.createQuery("from JuezEvento j join fetch j.usuario where j.evento.id in :ids order by j.id", JuezEvento.class)
                .setParameter("ids", eventoIds)
                .getResultList();
    }

    /** Las del juez, con el evento y su tienda, de la más nueva a la más vieja. */
    public List<JuezEvento> listarDe(Long usuarioId) {
        return em.createQuery("from JuezEvento j join fetch j.evento e join fetch e.tienda where j.usuario.id = :usuarioId and e.publicado order by e.inicio desc",
                        JuezEvento.class)
                .setParameter("usuarioId", usuarioId)
                .getResultList();
    }

    public Optional<JuezEvento> buscar(Long eventoId, Long usuarioId) {
        return primero(em.createQuery("from JuezEvento j where j.evento.id = :eventoId and j.usuario.id = :usuarioId", JuezEvento.class)
                .setParameter("eventoId", eventoId)
                .setParameter("usuarioId", usuarioId));
    }

    public boolean hayAceptados(Long eventoId) {
        return em.createQuery("select count(j) from JuezEvento j where j.evento.id = :eventoId and j.aceptado", Long.class)
                .setParameter("eventoId", eventoId)
                .getSingleResult() > 0;
    }
}
