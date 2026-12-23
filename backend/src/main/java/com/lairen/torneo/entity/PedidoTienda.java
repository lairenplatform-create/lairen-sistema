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

/**
 * El pedido de una tienda nueva (B3, V18). Lo hace una persona con cuenta; el admin lo aprueba (se crea la
 * tienda y esa persona queda de dueña) o lo rechaza con un motivo, y entonces se puede corregir y reenviar.
 * Cada persona tiene a lo sumo uno sin aprobar.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PedidoTienda extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    @Column(nullable = false, length = 60)
    private String nombre;

    /** Los días en que juega, en orden de la semana: "Martes, Viernes". */
    @Column(name = "dias_juego", nullable = false, length = 80)
    private String diasJuego;

    @Column(nullable = false, length = 200)
    private String direccion;

    @Column(nullable = false, length = 40)
    private String provincia;

    @Column(length = 80)
    private String ciudad;

    /** Lo ve solo el admin, para confirmar que la tienda es de quien la pide. */
    @Column(nullable = false, length = 30)
    private String whatsapp;

    @Column(length = 60)
    private String instagram;

    /** Opcional; al aprobarlo pasa a ser el de la tienda. */
    private byte[] logo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private EstadoPedido estado = EstadoPedido.PENDIENTE;

    /** Por qué lo rechazó el admin; null si no lo rechazó. */
    @Column(length = 500)
    private String motivo;

    /** La tienda que se creó al aprobarlo. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tienda_id")
    private Tienda tienda;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn = Instant.now();

    @Column(name = "cambiado_en", nullable = false)
    private Instant cambiadoEn = Instant.now();

    public PedidoTienda(Usuario usuario, DatosTienda datos) {
        this.usuario = usuario;
        poner(datos);
    }

    /** Lo corrige quien lo pidió: vuelve a esperar al admin. */
    public void corregir(DatosTienda datos) {
        poner(datos);
        estado = EstadoPedido.PENDIENTE;
        motivo = null;
        cambiadoEn = Instant.now();
    }

    public void rechazar(String motivo) {
        this.estado = EstadoPedido.RECHAZADO;
        this.motivo = motivo;
        cambiadoEn = Instant.now();
    }

    public void aprobar(Tienda tienda) {
        this.estado = EstadoPedido.APROBADO;
        this.tienda = tienda;
        cambiadoEn = Instant.now();
    }

    public boolean pendiente() {
        return estado == EstadoPedido.PENDIENTE;
    }

    private void poner(DatosTienda d) {
        nombre = d.nombre();
        diasJuego = d.diasJuego();
        direccion = d.direccion();
        provincia = d.provincia();
        ciudad = d.ciudad();
        whatsapp = d.whatsapp();
        instagram = d.instagram();
        logo = d.logo();
    }

    /** Los datos de la tienda, ya limpios (sin espacios de más, Instagram sin la arroba). */
    public record DatosTienda(String nombre, String diasJuego, String direccion, String provincia, String ciudad,
                              String whatsapp, String instagram, byte[] logo) {
    }
}
