package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Una tienda. Las 3 del torneo Entretienda las inserta V1__init.sql (con su regla y enTorneo); las demás se
 * registran solas y las aprueba el admin (V18): quedan fuera del torneo y sin regla.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Tienda extends EntidadBase {

    @Column(nullable = false, unique = true, length = 60)
    private String nombre;

    /** Solo las del torneo: el front elige con esto su logo y su color. Null en las que se registraron solas. */
    @Enumerated(EnumType.STRING)
    @Column(unique = true, length = 20)
    private ReglaEnum regla;

    /** Días en que juega, por ejemplo "Lunes" o "Martes, Viernes" (V5, V18). */
    @Column(name = "dia_juego", length = 80)
    private String diaJuego;

    @Column(length = 200)
    private String direccion;

    /** Si juega el torneo Entretienda (las 3 de siempre). Las semanas y las tablas miran solo a estas. */
    @Column(name = "en_torneo", nullable = false)
    private boolean enTorneo;

    @Column(length = 40)
    private String provincia;

    @Column(length = 80)
    private String ciudad;

    /** Pausada por el admin: su equipo no tiene el modo tienda hasta que la reactive (V19). */
    @Column(nullable = false)
    private boolean pausada;

    /** Usuario de Instagram, sin la arroba. */
    @Column(length = 60)
    private String instagram;

    public void pausar(boolean pausar) {
        pausada = pausar;
    }

    /** Una tienda nueva, con los datos del pedido que aprobó el admin: queda fuera del torneo. */
    public static Tienda nueva(PedidoTienda pedido) {
        Tienda t = new Tienda();
        t.nombre = pedido.getNombre();
        t.diaJuego = pedido.getDiasJuego();
        t.direccion = pedido.getDireccion();
        t.provincia = pedido.getProvincia();
        t.ciudad = pedido.getCiudad();
        t.instagram = pedido.getInstagram();
        return t;
    }
}
