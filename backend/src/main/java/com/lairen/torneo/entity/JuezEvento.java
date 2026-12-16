package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** B15: un juez que el admin asignó a un evento. Pendiente hasta que acepta; si rechaza, se borra. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class JuezEvento extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evento_id")
    private Evento evento;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    @Setter
    @Column(nullable = false)
    private boolean aceptado;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asignado_por_id")
    private Usuario asignadoPor;

    @Column(nullable = false, updatable = false)
    private Instant creadoEn = Instant.now();

    public JuezEvento(Evento evento, Usuario usuario, Usuario asignadoPor) {
        this.evento = evento;
        this.usuario = usuario;
        this.asignadoPor = asignadoPor;
    }
}
