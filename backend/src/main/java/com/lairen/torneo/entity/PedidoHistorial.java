package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Una persona pide que le sumen lo que jugó sin cuenta (V44). Al aprobarlo, rechazarlo o cancelarlo se borra. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PedidoHistorial extends EntidadBase {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    /** El jugador sin cuenta que dice ser. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "jugador_id")
    private Jugador jugador;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn = Instant.now();

    public PedidoHistorial(Usuario usuario, Jugador jugador) {
        this.usuario = usuario;
        this.jugador = jugador;
    }
}
