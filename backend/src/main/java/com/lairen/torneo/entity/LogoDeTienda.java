package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** El logo de una tienda, que sube el admin (B4). Aparte de Tienda para no leerlo con cada tienda. */
@Entity
@Table(name = "logo_tienda")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LogoDeTienda extends EntidadBase {

    @OneToOne(optional = false)
    @JoinColumn(name = "tienda_id", nullable = false, unique = true)
    private Tienda tienda;

    /** image/png, image/jpeg o image/webp. */
    @Column(nullable = false, length = 30)
    private String tipo;

    @Column(nullable = false)
    private byte[] datos;

    public LogoDeTienda(Tienda tienda) {
        this.tienda = tienda;
    }

    public void cambiar(String tipo, byte[] datos) {
        this.tipo = tipo;
        this.datos = datos;
        tienda.logoNuevo();
    }
}
