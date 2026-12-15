package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Una persona en el equipo de una tienda, con su rol (V16). Una persona puede estar en varias tiendas. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MiembroTienda extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tienda_id")
    private Tienda tienda;

    @Setter
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private RolTienda rol;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn = Instant.now();

    public MiembroTienda(Usuario usuario, Tienda tienda, RolTienda rol) {
        this.usuario = usuario;
        this.tienda = tienda;
        this.rol = rol;
    }

    /** Si su tienda no está pausada: solo así le da un modo. */
    public boolean activo() {
        return !tienda.isPausada();
    }

    public Modo modo() {
        return rol.modo();
    }
}
