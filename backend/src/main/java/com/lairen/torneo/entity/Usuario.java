package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import java.time.Instant;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.Set;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Una cuenta. Puede tener varios modos (B1, V16): jugador si tiene email, tienda o juez según su rol en el
 * equipo de cada tienda, y admin si lo dicen las variables de entorno (ADMINS).
 * Los jugadores se registran solos con email y contraseña, y entran recién al confirmar el email (V11).
 * Las cuentas sin email son las que creó un admin para una tienda (usuario y contraseña).
 */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Usuario extends EntidadBase {

    @Column(nullable = false, unique = true, length = 50)
    private String username;

    /** Null en una cuenta creada con Google que todavía no eligió contraseña (V12). */
    @Column(name = "password_hash", length = 100)
    private String passwordHash;

    /** Id de la cuenta de Google ("sub"), si entra con Google (V12). */
    @Column(name = "google_sub", unique = true)
    private String googleSub;

    /** El modo admin: lo deciden las variables de entorno al arrancar (InicializadorAdmins). */
    @Column(nullable = false)
    private boolean admin;

    /** Sus lugares en el equipo de cada tienda. */
    @Setter(AccessLevel.NONE)
    @OneToMany(mappedBy = "usuario")
    private Set<MiembroTienda> equipos = new HashSet<>();

    /** Nombre completo (obligatorio si tiene email). */
    @Column(length = 120)
    private String nombre;

    /** Email de la persona (en minúsculas). Las cuentas que creó un admin para una tienda no tienen. */
    @Column(length = 254)
    private String email;

    /** Una cuenta con email no puede entrar hasta confirmarlo con el link del mail. */
    @Column(name = "email_confirmado", nullable = false)
    private boolean emailConfirmado;

    /** El email al que quiere cambiar, hasta que lo confirme con el link; mientras tanto vale el de siempre. */
    @Column(name = "email_nuevo", length = 254)
    private String emailNuevo;

    /** Dónde juega (la elige en Mis datos). */
    @Column(length = 40)
    private String provincia;

    /** Su tienda de siempre (la elige en Mis datos). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tienda_siempre_id")
    private Tienda tiendaSiempre;

    /** Sube con cada foto nueva (cambia la dirección de la imagen); null si no tiene. */
    @Column(name = "foto_version")
    private Integer fotoVersion;

    /** Si los demás ven sus resultados en su perfil. */
    @Column(name = "ver_resultados", nullable = false)
    private boolean verResultados = true;

    /** Si los demás ven cómo le fue contra cada rival. */
    @Column(name = "ver_rivales", nullable = false)
    private boolean verRivales = true;

    /** Si los demás ven dónde juega. */
    @Column(name = "ver_lugar", nullable = false)
    private boolean verLugar = true;

    /** El jugador de las tablas de esta cuenta: se crea al confirmar el email. */
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jugador_id")
    private Jugador jugador;

    @Setter(AccessLevel.NONE)
    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn = Instant.now();

    /** Un usuario desactivado no puede entrar; no se borra nada. */
    @Column(nullable = false)
    private boolean activo = true;

    /**
     * Va en cada token (claim "ver"): si cambia, los tokens emitidos antes dejan de valer (V8).
     * Se incrementa con {@link #invalidarTokens()}.
     */
    @Setter(AccessLevel.NONE)
    @Column(name = "version_token", nullable = false)
    private int versionToken;

    /** Una cuenta con usuario y contraseña, sin email (la crea un admin para el equipo de una tienda). */
    public Usuario(String username, String passwordHash) {
        this.username = username;
        this.passwordHash = passwordHash;
    }

    /** Una cuenta de jugador, sin confirmar todavía. */
    public static Usuario jugador(String username, String passwordHash, String nombre, String email) {
        Usuario u = new Usuario(username, passwordHash);
        u.nombre = nombre;
        u.email = email;
        return u;
    }

    /** Una cuenta de jugador creada con Google: ya confirmada (Google verificó el email) y sin contraseña. */
    public static Usuario jugadorDeGoogle(String username, String nombre, String email, String googleSub) {
        Usuario u = jugador(username, null, nombre, email);
        u.googleSub = googleSub;
        u.emailConfirmado = true;
        return u;
    }

    /** Cómo se lo nombra en las pantallas y los mails: su nombre o, si no tiene, su usuario. */
    public String nombreParaMostrar() {
        return nombre != null ? nombre : username;
    }

    public void fotoNueva() {
        fotoVersion = fotoVersion == null ? 1 : fotoVersion + 1;
    }

    /** La dirección de su foto en el back, o null si no tiene. */
    public String rutaFoto() {
        return fotoVersion == null || jugador == null ? null : "/api/jugadores/" + jugador.getId() + "/foto?v=" + fotoVersion;
    }

    public boolean tieneClave() {
        return passwordHash != null;
    }

    public boolean esAdmin() {
        return admin;
    }

    /** Tiene el modo jugador: toda cuenta con email. */
    public boolean esJugador() {
        return email != null;
    }

    /** Un jugador que todavía no confirmó su email. */
    public boolean faltaConfirmarEmail() {
        return esJugador() && !emailConfirmado;
    }

    /** Sus modos. Los equipos tienen que venir cargados. */
    public Set<Modo> modos() {
        Set<Modo> modos = EnumSet.noneOf(Modo.class);
        if (esJugador()) {
            modos.add(Modo.JUGADOR);
        }
        if (admin) {
            modos.add(Modo.ADMIN);
        }
        equipos.stream().filter(MiembroTienda::activo).forEach(m -> modos.add(m.modo()));
        return modos;
    }

    /**
     * Si puede entrar: tiene que estar activo, haber confirmado su email (si tiene) y tener algún modo.
     * Los equipos tienen que venir cargados.
     */
    public boolean puedeEntrar() {
        return activo && !faltaConfirmarEmail() && !modos().isEmpty();
    }

    /** Corta todas las sesiones abiertas: los tokens ya emitidos dejan de valer en el próximo pedido. */
    public void invalidarTokens() {
        versionToken++;
    }
}
