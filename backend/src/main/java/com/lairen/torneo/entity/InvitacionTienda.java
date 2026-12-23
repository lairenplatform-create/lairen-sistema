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

/** Una invitación pendiente al equipo de una tienda (V17). Al aceptarla pasa a MiembroTienda y se borra. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class InvitacionTienda extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tienda_id")
    private Tienda tienda;

    /** A quién se invita. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    @Setter
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private RolTienda rol;

    /** Quién invitó; null si después borraron su cuenta. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invitado_por_id")
    private Usuario invitadoPor;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn = Instant.now();

    public InvitacionTienda(Tienda tienda, Usuario usuario, RolTienda rol, Usuario invitadoPor) {
        this.tienda = tienda;
        this.usuario = usuario;
        this.rol = rol;
        this.invitadoPor = invitadoPor;
    }

    /** Lo que queda al aceptarla. */
    public MiembroTienda aceptar() {
        return new MiembroTienda(usuario, tienda, rol);
    }
}
