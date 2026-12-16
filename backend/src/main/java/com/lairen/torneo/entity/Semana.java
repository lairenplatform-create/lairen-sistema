package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Grupo de 3 eventos, una por tienda. */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Semana extends EntidadBase {

    @Column(nullable = false, unique = true)
    private Integer numero;

    public Semana(Integer numero) {
        this.numero = numero;
    }
}
