package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Usuario. Los admins (hasta 2) se crean al arrancar desde las variables de entorno (T7). Los de tienda
 * (uno por tienda) los crea un script SQL o un admin, y los jueces un admin (V10).
 * Los jugadores se registran solos con email y contraseña, y entran recién al confirmar el email (V11).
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

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private RolUsuario rol = RolUsuario.ADMIN;

    /** Solo para los usuarios de tienda y los jueces. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tienda_id")
    private Tienda tienda;

    /** Nombre completo (obligatorio para los jueces). */
    @Column(length = 120)
    private String nombre;

    /** Email de un jugador (en minúsculas). Los demás usuarios no tienen. */
    @Column(length = 254)
    private String email;

    /** Un jugador no puede entrar hasta confirmar su email con el link del mail. */
    @Column(name = "email_confirmado", nullable = false)
    private boolean emailConfirmado;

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

    /** Un admin. */
    public Usuario(String username, String passwordHash) {
        this.username = username;
        this.passwordHash = passwordHash;
    }

    /** Un usuario de tienda. */
    public static Usuario deTienda(String username, String passwordHash, Tienda tienda) {
        Usuario u = new Usuario(username, passwordHash);
        u.rol = RolUsuario.TIENDA;
        u.tienda = tienda;
        return u;
    }

    /** Un juez de una tienda. */
    public static Usuario juez(String username, String passwordHash, String nombre, Tienda tienda) {
        Usuario u = new Usuario(username, passwordHash);
        u.rol = RolUsuario.JUEZ;
        u.nombre = nombre;
        u.tienda = tienda;
        return u;
    }

    /** Una cuenta de jugador, sin confirmar todavía. */
    public static Usuario jugador(String username, String passwordHash, String nombre, String email) {
        Usuario u = new Usuario(username, passwordHash);
        u.rol = RolUsuario.JUGADOR;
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

    public boolean tieneClave() {
        return passwordHash != null;
    }

    public boolean esAdmin() {
        return rol == RolUsuario.ADMIN;
    }

    public boolean esJuez() {
        return rol == RolUsuario.JUEZ;
    }

    public boolean esJugador() {
        return rol == RolUsuario.JUGADOR;
    }

    /** Un jugador que todavía no confirmó su email. */
    public boolean faltaConfirmarEmail() {
        return esJugador() && !emailConfirmado;
    }

    /**
     * Si puede entrar: tiene que estar activo; si es juez, ser el juez activo de su tienda; y si es
     * jugador, haber confirmado su email. La tienda tiene que venir cargada (si es juez).
     */
    public boolean puedeEntrar() {
        if (!activo || faltaConfirmarEmail()) {
            return false;
        }
        return !esJuez() || (tienda.getJuezActivo() != null && tienda.getJuezActivo().getId().equals(getId()));
    }

    /** Corta todas las sesiones abiertas: los tokens ya emitidos dejan de valer en el próximo pedido. */
    public void invalidarTokens() {
        versionToken++;
    }
}
