package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Un código de un link de mail (V11): confirmar el email o elegir una contraseña nueva.
 * Se guarda solo su hash; sirve una sola vez (se borra al usarlo) y vence.
 */
@Entity
@Table(name = "codigo_cuenta")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CodigoCuenta extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TipoCodigo tipo;

    /** SHA-256 del código, en hexadecimal. */
    @Column(nullable = false, unique = true, length = 64)
    private String hash;

    @Column(name = "vence_en", nullable = false)
    private Instant venceEn;

    public CodigoCuenta(Usuario usuario, TipoCodigo tipo, String hash, Instant ahora) {
        this.usuario = usuario;
        this.tipo = tipo;
        this.hash = hash;
        this.venceEn = ahora.plus(tipo.duracion());
    }

    public boolean vencido(Instant ahora) {
        return !ahora.isBefore(venceEn);
    }
}
