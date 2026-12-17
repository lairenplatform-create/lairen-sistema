package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderBy;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * B19: un Torneo Entretienda. Es la tabla general que suma las ligas que eligió el admin, por semana de
 * calendario, descartando la peor fecha de cada semana cerrada. No da pases (los dan las ligas).
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Entretienda extends EntidadBase {

    @Setter
    @Column(nullable = false, length = 80)
    private String nombre;

    @ManyToMany
    @JoinTable(name = "entretienda_liga", joinColumns = @JoinColumn(name = "entretienda_id"),
            inverseJoinColumns = @JoinColumn(name = "liga_id"))
    @OrderBy("id")
    private List<Liga> ligas = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "creado_por_id")
    private Usuario creadoPor;

    @Column(nullable = false, updatable = false)
    private Instant creadoEn = Instant.now();

    public Entretienda(String nombre, Usuario creadoPor) {
        this.nombre = nombre;
        this.creadoPor = creadoPor;
    }

    public void cambiarLigas(Collection<Liga> nuevas) {
        ligas.clear();
        ligas.addAll(nuevas);
    }
}
