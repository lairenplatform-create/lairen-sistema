package com.lairen.torneo.entity;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import java.util.ArrayList;
import java.util.List;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Una tienda. Las 3 primeras las inserta V1__init.sql (con su regla); las demás se
 * registran solas y las aprueba el admin (V18), sin regla.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Tienda extends EntidadBase {

    @Column(nullable = false, unique = true, length = 60)
    private String nombre;

    /** Solo las 3 primeras: el front elige con esto su logo y su color. Null en las que se registraron solas. */
    @Enumerated(EnumType.STRING)
    @Column(unique = true, length = 20)
    private ReglaEnum regla;

    /** Días en que juega, por ejemplo "Lunes" o "Martes, Viernes" (V5, V18). */
    @Column(name = "dia_juego", length = 80)
    private String diaJuego;

    @Column(length = 200)
    private String direccion;

    @Column(length = 40)
    private String provincia;

    @Column(length = 80)
    private String ciudad;

    /** Pausada por el admin: su equipo no tiene el modo tienda hasta que la reactive (V19). */
    @Column(nullable = false)
    private boolean pausada;

    /** Un lugar de una convención, no una tienda: sin equipo y fuera de la lista de tiendas (V40). */
    @Column(nullable = false)
    private boolean convencion;

    /** Usuario de Instagram, sin la arroba. */
    @Column(length = 60)
    private String instagram;

    /** Lo que cuenta la tienda de sí misma en su página (B4). */
    @Column(length = 1000)
    private String presentacion;

    /** WhatsApp público, si la tienda lo quiere mostrar (el del pedido lo ve solo el admin). */
    @Column(length = 30)
    private String whatsapp;

    @Column(length = 200)
    private String web;

    /** Sube con cada logo nuevo (cambia la dirección de la imagen); null si no tiene. */
    @Column(name = "logo_version")
    private Integer logoVersion;

    /** Cada día que juega con su horario; vacío si todavía no lo cargó (queda diaJuego). */
    @ElementCollection
    @CollectionTable(name = "tienda_horario", joinColumns = @JoinColumn(name = "tienda_id"))
    private List<Horario> horarios = new ArrayList<>();

    /** Los datos de su página. diaJuego sigue a los horarios: lo usan el torneo y las listas. */
    public void editar(Pagina p) {
        nombre = p.nombre();
        presentacion = p.presentacion();
        horarios.clear();
        horarios.addAll(p.horarios());
        diaJuego = String.join(", ", p.horarios().stream().map(Horario::dia).toList());
        direccion = p.direccion();
        provincia = p.provincia();
        ciudad = p.ciudad();
        instagram = p.instagram();
        whatsapp = p.whatsapp();
        web = p.web();
    }

    public void logoNuevo() {
        logoVersion = logoVersion == null ? 1 : logoVersion + 1;
    }

    /** Lo que edita el dueño en "Mi página", ya limpio (horarios en orden de la semana). */
    public record Pagina(String nombre, String presentacion, List<Horario> horarios, String direccion, String provincia,
                         String ciudad, String instagram, String whatsapp, String web) {
    }

    public void pausar(boolean pausar) {
        pausada = pausar;
    }

    /** El lugar de una convención, para los eventos que arma el admin ahí. */
    public static Tienda convencion(String nombre, String direccion) {
        Tienda t = new Tienda();
        t.nombre = nombre;
        t.direccion = direccion;
        t.convencion = true;
        return t;
    }

    /** Una tienda nueva, con los datos del pedido que aprobó el admin. */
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
