package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** La foto de perfil de una cuenta. Aparte de Usuario para no leerla con cada cuenta (como LogoDeTienda). */
@Entity
@Table(name = "foto_usuario")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class FotoDeUsuario extends EntidadBase {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false, unique = true)
    private Usuario usuario;

    /** image/png, image/jpeg o image/webp. */
    @Column(nullable = false, length = 30)
    private String tipo;

    @Column(nullable = false)
    private byte[] datos;

    public FotoDeUsuario(Usuario usuario) {
        this.usuario = usuario;
    }

    public void cambiar(String tipo, byte[] datos) {
        this.tipo = tipo;
        this.datos = datos;
        usuario.fotoNueva();
    }
}
