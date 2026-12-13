package com.lairen.torneo.repository;

import com.lairen.torneo.entity.RolUsuario;
import com.lairen.torneo.entity.Usuario;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class UsuarioRepository extends RepositorioBase<Usuario> {

    public UsuarioRepository() {
        super(Usuario.class);
    }

    /** Sin importar mayúsculas ("Juan" y "juan" son el mismo usuario), con su tienda ya cargada. */
    public Optional<Usuario> buscarPorUsername(String username) {
        return primero(em.createQuery(
                        "from Usuario u left join fetch u.tienda where lower(u.username) = lower(:username)", Usuario.class)
                .setParameter("username", username));
    }

    /** Sin importar mayúsculas. */
    public Optional<Usuario> buscarPorEmail(String email) {
        return primero(em.createQuery("from Usuario u where lower(u.email) = lower(:email)", Usuario.class)
                .setParameter("email", email));
    }

    /** Para el login: por email si tiene "@", si no por nombre de usuario. Con su tienda cargada. */
    public Optional<Usuario> buscarParaLogin(String usuarioOEmail) {
        if (!usuarioOEmail.contains("@")) {
            return buscarPorUsername(usuarioOEmail);
        }
        return primero(em.createQuery(
                        "from Usuario u left join fetch u.tienda where lower(u.email) = lower(:email)", Usuario.class)
                .setParameter("email", usuarioOEmail));
    }

    public Optional<Usuario> buscarPorGoogleSub(String googleSub) {
        return primero(em.createQuery("from Usuario u where u.googleSub = :sub", Usuario.class)
                .setParameter("sub", googleSub));
    }

    /** Un jugador con su jugador de las tablas. */
    /** La cuenta de un jugador de las tablas, si tiene. */
    public Optional<Usuario> buscarPorJugador(Long jugadorId) {
        return primero(em.createQuery("from Usuario u where u.jugador.id = :jugador", Usuario.class)
                .setParameter("jugador", jugadorId));
    }

    public Optional<Usuario> buscarConJugador(Long id) {
        return primero(em.createQuery("from Usuario u left join fetch u.jugador where u.id = :id", Usuario.class)
                .setParameter("id", id));
    }

    /** Con su tienda ya cargada (si es de tienda). */
    public Optional<Usuario> buscarConTienda(Long id) {
        return primero(em.createQuery("from Usuario u left join fetch u.tienda where u.id = :id", Usuario.class)
                .setParameter("id", id));
    }

    public List<Usuario> listarAdmins() {
        return em.createQuery("from Usuario u where u.rol = :rol", Usuario.class)
                .setParameter("rol", RolUsuario.ADMIN)
                .getResultList();
    }

    /** Usuarios de tienda y jueces, por tienda (primero el de tienda) y nombre; con la tienda y su juez activo. */
    public List<Usuario> listarDelPanel() {
        return em.createQuery("""
                        from Usuario u join fetch u.tienda t left join fetch t.juezActivo
                        where u.rol in :roles
                        order by t.id, u.rol desc, lower(u.username)""", Usuario.class)
                .setParameter("roles", List.of(RolUsuario.TIENDA, RolUsuario.JUEZ))
                .getResultList();
    }

    /** El usuario TIENDA de una tienda (hay uno como mucho). */
    public Optional<Usuario> buscarUsuarioDeTienda(Long tiendaId) {
        return primero(em.createQuery("from Usuario u where u.rol = :rol and u.tienda.id = :tienda", Usuario.class)
                .setParameter("rol", RolUsuario.TIENDA)
                .setParameter("tienda", tiendaId));
    }

    /** Los jueces de una tienda, por nombre. */
    public List<Usuario> listarJuecesDe(Long tiendaId) {
        return em.createQuery("""
                        from Usuario u
                        where u.rol = :rol and u.tienda.id = :tienda
                        order by lower(u.nombre), u.id""", Usuario.class)
                .setParameter("rol", RolUsuario.JUEZ)
                .setParameter("tienda", tiendaId)
                .getResultList();
    }
}
