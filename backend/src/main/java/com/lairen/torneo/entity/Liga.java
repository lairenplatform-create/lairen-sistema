package com.lairen.torneo.entity;

import com.lairen.torneo.service.tabla.ReglasLiga;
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

/** B16: la liga de una tienda. Sus fechas son eventos de la tienda con esta liga; la tabla se calcula, no se guarda. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Liga extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tienda_id")
    private Tienda tienda;

    @Setter
    @Column(nullable = false, length = 80)
    private String nombre;

    private int puntosVictoria;
    private int puntosEmpate;
    private int puntosDerrota;
    private int descartes;
    private int puntosAsistencia;
    private int extraGanador;

    /** B17: oficial = 8 fechas. Las oficiales y las que dan pase las aprueba el admin. */
    private boolean oficial;
    private boolean paseNacional;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private EstadoPedido estado = EstadoPedido.APROBADO;

    private String motivoRechazo;

    /** B18: cuántos clasifican al Nacional (solo si da pase). */
    @Setter
    private Integer clasifican;

    /** B18: cerrada, su tabla final queda guardada y no se reabre. */
    private Instant cerradaEn;

    /** B20: el evento del repechaje (null si no hay o todavía no se armó). */
    @Setter
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "repechaje_id")
    private Evento repechaje;

    /** B20: el repechaje ya se armó (con evento, o resuelto sin él): no se arma otro. */
    @Setter
    private boolean repechajeArmado;

    /** B20: cerrada con pase y sin repechaje: la tienda lo arma ahora o más tarde. */
    public boolean repechajePendiente() {
        return cerrada() && paseNacional && !repechajeArmado;
    }

    public boolean cerrada() {
        return cerradaEn != null;
    }

    public void cerrar() {
        cerradaEn = Instant.now();
    }

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "creada_por_id")
    private Usuario creadaPor;

    @Column(nullable = false, updatable = false)
    private Instant creadaEn = Instant.now();

    public Liga(Tienda tienda, String nombre, ReglasLiga reglas, boolean oficial, boolean paseNacional, Usuario creadaPor) {
        this.tienda = tienda;
        this.nombre = nombre;
        this.creadaPor = creadaPor;
        cambiarReglas(reglas, oficial, paseNacional);
        mandar();
    }

    /** Las fechas que tiene una oficial. */
    public static final int FECHAS_OFICIAL = 8;

    public boolean necesitaAprobacion() {
        return oficial || paseNacional;
    }

    /** Pendiente si la tiene que aprobar el admin; si no, arranca sola. */
    public void mandar() {
        estado = necesitaAprobacion() ? EstadoPedido.PENDIENTE : EstadoPedido.APROBADO;
        motivoRechazo = null;
    }

    public boolean aprobada() {
        return estado == EstadoPedido.APROBADO;
    }

    public void aprobar() {
        estado = EstadoPedido.APROBADO;
        motivoRechazo = null;
    }

    public void rechazar(String motivo) {
        estado = EstadoPedido.RECHAZADO;
        motivoRechazo = motivo;
    }

    public ReglasLiga reglas() {
        return new ReglasLiga(puntosVictoria, puntosEmpate, puntosDerrota, descartes, puntosAsistencia, extraGanador);
    }

    public void cambiarReglas(ReglasLiga r, boolean oficial, boolean paseNacional) {
        this.oficial = oficial;
        this.paseNacional = paseNacional;
        puntosVictoria = r.victoria();
        puntosEmpate = r.empate();
        puntosDerrota = r.derrota();
        descartes = r.descartes();
        puntosAsistencia = r.asistencia();
        extraGanador = r.extraGanador();
    }
}
