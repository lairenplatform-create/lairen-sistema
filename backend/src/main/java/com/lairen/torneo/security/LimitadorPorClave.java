package com.lairen.torneo.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Cuenta pedidos por clave (una IP, un usuario) en ventanas fijas: a lo sumo {@code limite} por
 * {@code ventana}; pasado eso, hasta que la ventana termina, {@link #consumir} devuelve false.
 *
 * Vive en memoria: alcanza con una sola instancia del back. Para que muchas claves
 * distintas (por ejemplo, IPs inventadas) no llenen la memoria, se limpian las ventanas vencidas
 * cuando el mapa crece, y si aun así sigue lleno se vacía.
 */
public class LimitadorPorClave {

    static final int MAXIMO_CLAVES = 10_000;

    private record Ventana(Instant inicio, int cantidad) {
    }

    private final int limite;
    private final Duration ventana;
    private final Clock reloj;
    private final ConcurrentHashMap<String, Ventana> ventanas = new ConcurrentHashMap<>();

    public LimitadorPorClave(int limite, Duration ventana) {
        this(limite, ventana, Clock.systemUTC());
    }

    LimitadorPorClave(int limite, Duration ventana, Clock reloj) {
        this.limite = limite;
        this.ventana = ventana;
        this.reloj = reloj;
    }

    /** Cuenta un pedido. @return false si esa clave ya llegó al límite en esta ventana */
    public boolean consumir(String clave) {
        return sumar(clave) <= limite;
    }

    /** Suma uno sin preguntar (por ejemplo, un login fallido). */
    public void registrar(String clave) {
        sumar(clave);
    }

    /** Sin contar nada: si la clave ya llegó al límite en esta ventana. */
    public boolean agotado(String clave) {
        Ventana v = ventanas.get(clave);
        return v != null && vigente(v, reloj.instant()) && v.cantidad() >= limite;
    }

    public void olvidar(String clave) {
        ventanas.remove(clave);
    }

    private int sumar(String clave) {
        Instant ahora = reloj.instant();
        if (ventanas.size() >= MAXIMO_CLAVES) {
            limpiar(ahora);
        }
        Ventana nueva = ventanas.compute(clave, (k, v) -> v == null || !vigente(v, ahora)
                ? new Ventana(ahora, 1)
                : new Ventana(v.inicio(), v.cantidad() + 1));
        return nueva.cantidad();
    }

    private boolean vigente(Ventana v, Instant ahora) {
        return v.inicio().plus(ventana).isAfter(ahora);
    }

    private void limpiar(Instant ahora) {
        ventanas.values().removeIf(v -> !vigente(v, ahora));
        if (ventanas.size() >= MAXIMO_CLAVES) {
            ventanas.clear();
        }
    }
}
