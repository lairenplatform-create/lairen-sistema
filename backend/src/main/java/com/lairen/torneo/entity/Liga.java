package com.lairen.torneo.entity;

import com.lairen.torneo.service.tabla.ReglasLiga;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "creada_por_id")
    private Usuario creadaPor;

    @Column(nullable = false, updatable = false)
    private Instant creadaEn = Instant.now();

    public Liga(Tienda tienda, String nombre, ReglasLiga reglas, Usuario creadaPor) {
        this.tienda = tienda;
        this.nombre = nombre;
        this.creadaPor = creadaPor;
        cambiarReglas(reglas);
    }

    public ReglasLiga reglas() {
        return new ReglasLiga(puntosVictoria, puntosEmpate, puntosDerrota, descartes, puntosAsistencia, extraGanador);
    }

    public void cambiarReglas(ReglasLiga r) {
        puntosVictoria = r.victoria();
        puntosEmpate = r.empate();
        puntosDerrota = r.derrota();
        descartes = r.descartes();
        puntosAsistencia = r.asistencia();
        extraGanador = r.extraGanador();
    }
}
