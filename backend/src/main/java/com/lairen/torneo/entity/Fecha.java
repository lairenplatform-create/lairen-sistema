package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.time.Instant;
import java.time.LocalDate;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Un torneo jugado en una tienda, dentro de una semana.
 * Si la tienda no jugó esa semana, la fecha queda en estado NO_JUGADA.
 */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Fecha extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tienda_id")
    private Tienda tienda;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "semana_id")
    private Semana semana;

    private LocalDate dia;

    /** Hora de inicio programada. */
    private Instant inicio;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EstadoFecha estado;

    /** True cuando los resultados ya no cambian (la fecha terminó). Cierra la semana en las tablas. */
    @Column(nullable = false)
    private boolean definitiva;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cargada_por_id")
    private Usuario cargadaPor;

    /** Lugares para anotarse (V13). Obligatorio al crearla; null en las no jugadas. */
    private Integer cupo;

    /** Cuántas rondas suizas (V14): se propone al empezar según los presentes y el juez la ajusta. */
    @Column(name = "rondas_suizas")
    private Integer rondasSuizas;

    /** Top cut que eligió la tienda al crearla: 4, 8, 16 o 32; null = sin top. */
    @Column(name = "top_cut")
    private Integer topCut;

    /** Ronda cuyo reloj está corriendo (V15) y desde cuándo; null hasta que el juez lo larga. */
    @Column(name = "reloj_ronda")
    private Integer relojRonda;

    @Column(name = "reloj_inicio")
    private Instant relojInicio;

    /** El corte que se jugó de verdad (más chico si quedaron menos jugadores); null hasta empezarlo. */
    private Integer corte;

    /** Se puede anotar, bajar y marcar presentes hasta que la tienda la empieza. */
    public boolean inscripcionAbierta() {
        return estado == EstadoFecha.PROXIMA;
    }

    public Fecha(Tienda tienda, Semana semana, EstadoFecha estado, Usuario cargadaPor) {
        this.tienda = tienda;
        this.semana = semana;
        this.estado = estado;
        this.cargadaPor = cargadaPor;
    }

    /** Fecha que la tienda no jugó esa semana (RF-09). */
    public static Fecha noJugada(Tienda tienda, Semana semana, Usuario cargadaPor) {
        Fecha fecha = new Fecha(tienda, semana, EstadoFecha.NO_JUGADA, cargadaPor);
        fecha.definitiva = true;
        return fecha;
    }
}
