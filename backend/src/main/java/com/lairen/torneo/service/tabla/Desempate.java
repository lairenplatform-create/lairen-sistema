package com.lairen.torneo.service.tabla;

import java.math.BigDecimal;
import java.text.Collator;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Ordena una tabla y asigna posiciones. Lo usan la tabla de cada tienda y la tabla general.
 *
 * Criterios, en orden:
 * 1. total, de mayor a menor;
 * 2. promedio de oponente sobre los eventos que cuentan, de mayor a menor (sin dato = último);
 * 3. cara a cara: victorias contra los otros empatados (mini-liga; con 2 es "quién le ganó a quién");
 * 4. mejor puesto individual en un evento que cuente; si coincide, el segundo mejor, y así;
 * 5. si sigue igual, comparten la posición (1, 2, 2, 4) y se listan en orden alfabético.
 */
public final class Desempate {

    private static final Collator ALFABETICO = Collator.getInstance(Locale.of("es"));

    static {
        ALFABETICO.setStrength(Collator.SECONDARY); // ignora mayúsculas, respeta acentos
    }

    private Desempate() {
    }

    /**
     * @param jugadorId            jugador (ya resuelto si hubo merge)
     * @param promedioOponente     null si no hay ningún evento con dato
     * @param posicionesQueCuentan puesto en cada evento jugado que no fue descartada
     */
    public record Candidato(long jugadorId, String nombre, int total, BigDecimal promedioOponente,
                            List<Integer> posicionesQueCuentan) {
    }

    public record Posicionado(int posicion, Candidato candidato) {
    }

    public static List<Posicionado> ordenar(List<Candidato> candidatos, List<PartidoParaTabla> partidos) {
        List<List<Candidato>> bloques = new ArrayList<>();

        // 1 y 2: total y promedio de oponente
        for (List<Candidato> grupo : agrupar(candidatos, Comparator
                .comparingInt(Candidato::total).reversed()
                .thenComparing(Candidato::promedioOponente,
                        Comparator.nullsLast(Comparator.<BigDecimal>reverseOrder())))) {

            // 3: cara a cara entre los empatados
            Map<Long, Long> victorias = victoriasDentroDelGrupo(grupo, partidos);
            for (List<Candidato> subgrupo : agrupar(grupo,
                    Comparator.comparing((Candidato c) -> victorias.get(c.jugadorId())).reversed())) {

                // 4: mejor puesto en un evento que cuente
                for (List<Candidato> empatados : agrupar(subgrupo, Desempate::compararPuestos)) {
                    // 5: comparten posición, en orden alfabético
                    empatados.sort(Comparator.comparing(Candidato::nombre, ALFABETICO));
                    bloques.add(empatados);
                }
            }
        }

        List<Posicionado> tabla = new ArrayList<>();
        int anteriores = 0;
        for (List<Candidato> bloque : bloques) {
            int posicion = anteriores + 1;
            bloque.forEach(c -> tabla.add(new Posicionado(posicion, c)));
            anteriores += bloque.size();
        }
        return tabla;
    }

    /** Ordena con el comparador y junta en grupos los que quedan iguales. */
    private static List<List<Candidato>> agrupar(List<Candidato> lista, Comparator<Candidato> orden) {
        List<Candidato> ordenada = lista.stream().sorted(orden).toList();
        List<List<Candidato>> grupos = new ArrayList<>();
        for (Candidato c : ordenada) {
            if (!grupos.isEmpty() && orden.compare(grupos.getLast().getFirst(), c) == 0) {
                grupos.getLast().add(c);
            } else {
                grupos.add(new ArrayList<>(List.of(c)));
            }
        }
        return grupos;
    }

    private static Map<Long, Long> victoriasDentroDelGrupo(List<Candidato> grupo, List<PartidoParaTabla> partidos) {
        return grupo.stream().collect(Collectors.toMap(Candidato::jugadorId, c -> grupo.stream()
                .filter(rival -> rival.jugadorId() != c.jugadorId())
                .mapToLong(rival -> partidos.stream()
                        .filter(p -> p.ganoContra(c.jugadorId(), rival.jugadorId()))
                        .count())
                .sum()));
    }

    /** Puestos ordenados de mejor a peor; gana el primero que sea mejor. Si uno es prefijo del otro, gana el más largo. */
    private static int compararPuestos(Candidato a, Candidato b) {
        List<Integer> pa = a.posicionesQueCuentan().stream().sorted().toList();
        List<Integer> pb = b.posicionesQueCuentan().stream().sorted().toList();
        for (int i = 0; i < Math.min(pa.size(), pb.size()); i++) {
            int cmp = Integer.compare(pa.get(i), pb.get(i));
            if (cmp != 0) {
                return cmp;
            }
        }
        return Integer.compare(pb.size(), pa.size());
    }
}
