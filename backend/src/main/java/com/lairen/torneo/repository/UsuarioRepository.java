package com.lairen.torneo.repository;

import com.lairen.torneo.entity.Usuario;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
public class UsuarioRepository extends RepositorioBase<Usuario> {

    /** La cuenta con sus equipos y las tiendas de cada uno: lo que hace falta para saber sus modos. */
    private static final String CON_EQUIPOS = "select distinct u from Usuario u left join fetch u.equipos e left join fetch e.tienda ";

    public UsuarioRepository() {
        super(Usuario.class);
    }

    /** Sin importar mayúsculas ("Juan" y "juan" son el mismo usuario), con sus equipos ya cargados. */
    public Optional<Usuario> buscarPorUsername(String username) {
        return primero(em.createQuery(CON_EQUIPOS + "where lower(u.username) = lower(:username)", Usuario.class)
                .setParameter("username", username));
    }

    /** Sin importar mayúsculas. */
    public Optional<Usuario> buscarPorEmail(String email) {
        return primero(em.createQuery("from Usuario u where lower(u.email) = lower(:email)", Usuario.class)
                .setParameter("email", email));
    }

    /** Para el login: por email si tiene "@", si no por nombre de usuario. Con sus equipos cargados. */
    public Optional<Usuario> buscarParaLogin(String usuarioOEmail) {
        if (!usuarioOEmail.contains("@")) {
            return buscarPorUsername(usuarioOEmail);
        }
        return primero(em.createQuery(CON_EQUIPOS + "where lower(u.email) = lower(:email)", Usuario.class)
                .setParameter("email", usuarioOEmail));
    }

    public Optional<Usuario> buscarPorGoogleSub(String googleSub) {
        return primero(em.createQuery("from Usuario u where u.googleSub = :sub", Usuario.class)
                .setParameter("sub", googleSub));
    }

    /** Las cuentas de esos jugadores de las tablas (más de una, si se unieron). */
    public List<Usuario> listarPorJugadores(Collection<Long> jugadores) {
        return em.createQuery("from Usuario u where u.jugador.id in :jugadores order by u.id", Usuario.class)
                .setParameter("jugadores", jugadores)
                .getResultList();
    }

    /** Las cuentas que juegan, por nombre. */
    public List<Usuario> listarQueJuegan() {
        return em.createQuery("from Usuario u join fetch u.jugador order by lower(coalesce(u.nombre, u.username)), u.id", Usuario.class)
                .getResultList();
    }

    /** La cuenta de un jugador de las tablas, si tiene. */
    public Optional<Usuario> buscarPorJugador(Long jugadorId) {
        return primero(em.createQuery("from Usuario u where u.jugador.id = :jugador", Usuario.class)
                .setParameter("jugador", jugadorId));
    }

    /** Un jugador con su jugador de las tablas. */
    public Optional<Usuario> buscarConJugador(Long id) {
        return primero(em.createQuery("from Usuario u left join fetch u.jugador where u.id = :id", Usuario.class)
                .setParameter("id", id));
    }

    /** Con sus equipos ya cargados (para saber sus modos). */
    public Optional<Usuario> buscarConEquipos(Long id) {
        return primero(em.createQuery(CON_EQUIPOS + "where u.id = :id", Usuario.class)
                .setParameter("id", id));
    }

    /** Lo mismo, si ese token sigue valiendo: no cambió la versión de la cuenta ni se cerró con "Salir". Va en cada pedido. */
    public Optional<Usuario> buscarConSesion(Long id, long version, String jti) {
        return primero(em.createQuery(CON_EQUIPOS + """
                        where u.id = :id and u.versionToken = :version
                          and not exists (select 1 from TokenRevocado t where t.jti = :jti)""", Usuario.class)
                .setParameter("id", id)
                .setParameter("version", (int) version)
                .setParameter("jti", jti));
    }

    public List<Usuario> listarAdmins() {
        return em.createQuery("from Usuario u where u.admin = true", Usuario.class).getResultList();
    }

    /** Las cuentas con esos nombres de usuario, sin importar mayúsculas. */
    public List<Usuario> listarPorUsernames(Collection<String> usernames) {
        return em.createQuery("from Usuario u where lower(u.username) in :usernames", Usuario.class)
                .setParameter("usernames", usernames.stream().map(String::toLowerCase).toList())
                .getResultList();
    }
}
