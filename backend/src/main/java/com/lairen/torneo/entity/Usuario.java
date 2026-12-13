package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Usuario. Los admins (hasta 2) se crean al arrancar desde las variables de entorno (T7). Los de tienda
 * (uno por tienda) los crea un script SQL o un admin, y los jueces un admin (V10).
 * Las cuentas de jugador llegan en S3.
 */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Usuario extends EntidadBase {

    @Column(nullable = false, unique = true, length = 50)
    private String username;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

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

    public boolean esAdmin() {
        return rol == RolUsuario.ADMIN;
    }

    public boolean esJuez() {
        return rol == RolUsuario.JUEZ;
    }

    /**
     * Si puede entrar: tiene que estar activo y, si es juez, ser el juez activo de su tienda.
     * La tienda tiene que venir cargada (si es juez).
     */
    public boolean puedeEntrar() {
        if (!activo) {
            return false;
        }
        return !esJuez() || (tienda.getJuezActivo() != null && tienda.getJuezActivo().getId().equals(getId()));
    }

    /** Corta todas las sesiones abiertas: los tokens ya emitidos dejan de valer en el próximo pedido. */
    public void invalidarTokens() {
        versionToken++;
    }
}
