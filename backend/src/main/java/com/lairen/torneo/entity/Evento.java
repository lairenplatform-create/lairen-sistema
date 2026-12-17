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
 * Un evento jugado en una tienda. Las fechas de liga del Torneo Entretienda van dentro de una semana (si la
 * tienda no jugó esa semana, el evento queda en estado NO_JUGADA); los torneos y los especiales no (B6).
 */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Evento extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tienda_id")
    private Tienda tienda;

    /** B16: la liga de la que es fecha; null si no es de ninguna. */
    @Setter
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "liga_id")
    private Liga liga;

    /** Solo las fechas de liga tienen semana. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "semana_id")
    private Semana semana;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TipoEvento tipo;

    /** Nombre de los torneos y especiales; null en las fechas de liga (se nombran por su semana). */
    private String nombre;

    private LocalDate dia;

    /** Hora de inicio programada. */
    private Instant inicio;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EstadoEvento estado;

    /** True cuando los resultados ya no cambian (el evento terminó). Cierra la semana en las tablas. */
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

    /** B7: el suizo y el top se juegan a 1 o al mejor de 3. */
    @Column(name = "mejor_de_suizo", nullable = false)
    private int mejorDeSuizo = 1;

    @Column(name = "mejor_de_top", nullable = false)
    private int mejorDeTop = 1;

    /** Texto libre, solo se muestra; null = sin formato. */
    private String formato;

    /** B8: pide deck list; se carga hasta listaHasta (null = hasta que empieza). */
    @Column(name = "pide_lista", nullable = false)
    private boolean pideLista;

    @Column(name = "lista_hasta")
    private Instant listaHasta;

    /** B9: antes de cada ronda, 5 minutos para ver el mazo del rival y sidear (solo si pide lista). */
    @Column(name = "ver_mazo", nullable = false)
    private boolean verMazo;

    /** Se puede cargar o cambiar la deck list: antes de empezar y antes del plazo. */
    public boolean listaAbierta(Instant ahora) {
        return inscripcionAbierta() && (listaHasta == null || ahora.isBefore(listaHasta));
    }

    /** Se puede anotar, bajar y marcar presentes hasta que la tienda la empieza. */
    public boolean inscripcionAbierta() {
        return estado == EstadoEvento.PROXIMA;
    }

    /** Una fecha de liga del Torneo Entretienda. */
    public Evento(Tienda tienda, Semana semana, EstadoEvento estado, Usuario cargadaPor) {
        this(tienda, TipoEvento.FECHA_LIGA, null, estado, cargadaPor);
        this.semana = semana;
    }

    /** Un torneo o un especial: sin semana, próximo. Sin nombre se llama "Torneo de la tienda". */
    public Evento(Tienda tienda, TipoEvento tipo, String nombre, Usuario cargadaPor) {
        this(tienda, tipo, nombre == null || nombre.isBlank() ? tipo.texto() + " de " + tienda.getNombre() : nombre.strip(),
                EstadoEvento.PROXIMA, cargadaPor);
    }

    private Evento(Tienda tienda, TipoEvento tipo, String nombre, EstadoEvento estado, Usuario cargadaPor) {
        this.tienda = tienda;
        this.tipo = tipo;
        this.nombre = nombre;
        this.estado = estado;
        this.cargadaPor = cargadaPor;
    }

    /** Número de semana; null si no es una fecha de liga. */
    public Integer numeroDeSemana() {
        return semana == null ? null : semana.getNumero();
    }

    /** Cómo se lo nombra en un mensaje: su nombre, o "el evento de Antigua de la semana 1". */
    public String titulo() {
        return nombre != null ? nombre : "el evento de " + tienda.getNombre() + " de la semana " + semana.getNumero();
    }

    /** Evento que la tienda no jugó esa semana (RF-09). */
    public static Evento noJugado(Tienda tienda, Semana semana, Usuario cargadaPor) {
        Evento evento = new Evento(tienda, semana, EstadoEvento.NO_JUGADA, cargadaPor);
        evento.definitiva = true;
        return evento;
    }
}
