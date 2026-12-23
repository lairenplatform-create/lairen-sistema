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
 * Un evento jugado en una tienda: un torneo o un especial (B6). Si es fecha de una liga, suma en su tabla y
 * en la de los Entretienda que la incluyen (B19).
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

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TipoEvento tipo;

    /** Siempre tiene: sin nombre al crearlo se llama "Torneo de la tienda". */
    private String nombre;

    private LocalDate dia;

    /** Hora de inicio programada. */
    private Instant inicio;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EstadoEvento estado;

    /** True cuando los resultados ya no cambian (el evento terminó). Cierra su semana en el Entretienda. */
    @Column(nullable = false)
    private boolean definitiva;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cargada_por_id")
    private Usuario cargadaPor;

    /** Lugares para anotarse (V13). Obligatorio al crearlo. */
    private Integer cupo;

    /** Cuántas rondas suizas (V14): se propone al empezar según los presentes y el juez la ajusta. */
    @Column(name = "rondas_suizas")
    private Integer rondasSuizas;

    /** Cuántos pasan al corte, los que haya elegido la tienda (2 o más); null = sin top. */
    @Column(name = "top_cut")
    private Integer topCut;

    /** Ronda cuyo reloj está corriendo (V15) y desde cuándo; null hasta que el juez lo larga. */
    @Column(name = "reloj_ronda")
    private Integer relojRonda;

    @Column(name = "reloj_inicio")
    private Instant relojInicio;

    /** Desde cuándo está en pausa el reloj; null si corre. */
    @Column(name = "reloj_pausa")
    private Instant relojPausa;

    /** False: guardado sin publicar; solo lo ve quien lo organiza y nadie se puede anotar. */
    @Column(nullable = false)
    private boolean publicado = true;

    /** La llave que se jugó (potencia de 2: un top 6 va en una de 8, con dos que pasan directo); null hasta empezarla. */
    private Integer corte;

    /** B7: el suizo y el top se juegan a 1 o al mejor de 3. */
    @Column(name = "mejor_de_suizo", nullable = false)
    private int mejorDeSuizo = 1;

    @Column(name = "mejor_de_top", nullable = false)
    private int mejorDeTop = 1;

    /** Uno de Formato.LISTA (los eventos viejos tienen texto libre); null = sin formato. */
    private String formato;

    /** B8: pide deck list; se carga hasta listaHasta (null = hasta que empieza). */
    @Column(name = "pide_lista", nullable = false)
    private boolean pideLista;

    @Column(name = "lista_hasta")
    private Instant listaHasta;

    /** B9: antes de cada ronda, 5 minutos para ver el mazo del rival y sidear (solo si pide lista). */
    @Column(name = "ver_mazo", nullable = false)
    private boolean verMazo;

    /** B21: el admin ya confirmó los pases al Nacional de este regional o Cup. */
    @Column(name = "pases_confirmados", nullable = false)
    private boolean pasesConfirmados;

    /** Dónde se juega, si no es en la tienda que lo organiza. */
    @Column(length = 200)
    private String direccion;

    /** A qué da pases; null = no da. Al crearlo, lo que dice el reglamento para su tipo. */
    @Enumerated(EnumType.STRING)
    @Column(name = "pases_destino", length = 20)
    private DestinoPase pasesDestino;

    /** B22: los que el admin suma a los del reglamento, y por qué (lo ven los jugadores). */
    @Column(name = "pases_extra", nullable = false)
    private int pasesExtra;

    @Column(name = "pases_motivo", length = 150)
    private String pasesMotivo;

    /** Se puede cargar o cambiar la deck list: antes de empezar y antes del plazo. */
    public boolean listaAbierta(Instant ahora) {
        return inscripcionAbierta() && (listaHasta == null || ahora.isBefore(listaHasta));
    }

    /** Se puede anotar, bajar y marcar presentes hasta que la tienda la empieza. */
    public boolean inscripcionAbierta() {
        return estado == EstadoEvento.PROXIMA;
    }

    /** Un torneo o un especial, próximo. Sin nombre se llama "Torneo de la tienda". */
    public Evento(Tienda tienda, TipoEvento tipo, String nombre, Usuario cargadaPor) {
        this.tienda = tienda;
        this.tipo = tipo;
        this.nombre = nombre == null || nombre.isBlank() ? tipo.texto() + " de " + tienda.getNombre() : nombre.strip();
        this.pasesDestino = tipo.daPaseA();
        this.estado = EstadoEvento.PROXIMA;
        this.cargadaPor = cargadaPor;
    }
}
