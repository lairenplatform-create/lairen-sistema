package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Un jugador del torneo (lo que suma en las tablas). En S3 se vincula a su cuenta de usuario; los que
 * agregan la tienda o el juez sin cuenta quedan sin vincular hasta que se unan (merge).
 */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Jugador extends EntidadBase {

    @Column(nullable = false, length = 200)
    private String nombre;

    /** Si no es null, este registro se trata como el jugador destino en todos los cálculos (merge). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "unido_a_id")
    private Jugador unidoA;

    public Jugador(String nombre) {
        this.nombre = nombre;
    }

    /** Si dos registros se unieron, el límite de la cadena evita un ciclo infinito si los datos estuvieran mal. */
    private static final int MAXIMO_DE_UNIONES = 100;

    /** El jugador que lo representa en todo: él mismo, o al que fue unido (sigue la cadena A → B → C). */
    public Jugador principal() {
        Jugador actual = this;
        for (int pasos = 0; actual.unidoA != null && pasos < MAXIMO_DE_UNIONES; pasos++) {
            actual = actual.unidoA;
        }
        return actual;
    }

    /**
     * Para cada jugador de la lista (por id), su principal. Usa los de la misma lista para seguir la
     * cadena, así no va a la base una vez por jugador.
     */
    public static Map<Long, Jugador> principales(Collection<Jugador> todos) {
        Map<Long, Jugador> porId = todos.stream().collect(Collectors.toMap(Jugador::getId, Function.identity()));
        Map<Long, Jugador> principal = new HashMap<>();
        for (Jugador j : todos) {
            Jugador actual = j;
            for (int pasos = 0; actual.unidoA != null && pasos < MAXIMO_DE_UNIONES; pasos++) {
                actual = porId.getOrDefault(actual.unidoA.getId(), actual.unidoA);
            }
            principal.put(j.getId(), actual);
        }
        return principal;
    }
}
