package com.lairen.torneo.entity;

import com.lairen.torneo.service.tabla.ReglasLiga;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderColumn;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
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

    /** Solo en las creadas cuando se elegía cuántos clasifican; en las demás va el campeón. */
    private Integer clasifican;

    @Setter
    private String descripcion;

    /** Cómo se juegan sus fechas. */
    @Setter
    @Column(nullable = false, length = 40)
    private String formato = "Construido";

    @Setter
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private Cada cada = Cada.SEMANA;

    @Setter
    private int cupo = 16;

    @Setter
    private int mejorDe = 1;

    @Setter
    private boolean pideLista;

    /** Las que escribe la tienda: sus puntos se cargan como ajustes. */
    @ElementCollection
    @CollectionTable(name = "liga_regla", joinColumns = @JoinColumn(name = "liga_id"))
    @OrderColumn(name = "orden")
    @Column(name = "texto", nullable = false, length = 200)
    private List<String> reglasPropias = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "liga_premio", joinColumns = @JoinColumn(name = "liga_id"))
    @OrderColumn(name = "orden")
    private List<PremioLiga> premios = new ArrayList<>();

    /** B18: cerrada, su tabla final queda guardada hasta que la reabran. */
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

    public void reabrir() {
        cerradaEn = null;
        repechaje = null;
        repechajeArmado = false;
    }

    /** Cuántos van directo al Nacional al cerrarla. */
    public int clasificanDirecto() {
        return !paseNacional ? 0 : clasifican == null ? 1 : clasifican;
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
