package com.lairen.torneo.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Una tienda que sigue una cuenta: lo de esa tienda le aparece primero. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TiendaSeguida extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tienda_id")
    private Tienda tienda;

    public TiendaSeguida(Usuario usuario, Tienda tienda) {
        this.usuario = usuario;
        this.tienda = tienda;
    }
}
