package com.lairen.torneo.security;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * La IP de quien hace el pedido, para los límites por IP.
 *
 * En producción la app está detrás de un proxy: la conexión llega siempre desde el proxy y la IP real viene
 * en X-Forwarded-For. Ese header lo puede escribir también el cliente, y cada proxy agrega al final la
 * IP desde la que le llegó el pedido. Por eso se cuenta desde el final: con {@code proxies} proxies de
 * confianza delante (seguridad.proxies-confiables, 1 por defecto), la IP real es la que agregó el primero
 * de ellos, y lo que el cliente haya escrito antes se ignora. Con 0 se ignora el header (sin proxy,
 * como en desarrollo).
 *
 * Para verificar en producción cuántas entradas trae el header, se loguea cuando cambia la cantidad
 * (sin las IPs): un pedido normal da la cantidad de proxies; uno con un X-Forwarded-For inventado, una más.
 */
@Slf4j
@Component
public class IpCliente {

    private static final int LARGO_MAXIMO = 45; // el largo máximo de una IPv6 escrita

    private final int proxies;
    private final AtomicInteger ultimaCantidad = new AtomicInteger(-1);

    public IpCliente(@Value("${seguridad.proxies-confiables:1}") int proxies) {
        this.proxies = Math.max(0, proxies);
    }

    public String de(HttpServletRequest request) {
        String reenviada = request.getHeader("X-Forwarded-For");
        if (proxies == 0 || reenviada == null || reenviada.isBlank()) {
            return request.getRemoteAddr();
        }
        List<String> entradas = Arrays.stream(reenviada.split(",")).map(String::trim).toList();
        if (ultimaCantidad.getAndSet(entradas.size()) != entradas.size()) {
            log.info("X-Forwarded-For llega con {} entradas (proxies de confianza: {})", entradas.size(), proxies);
        }
        int indice = entradas.size() - proxies;
        if (indice < 0) { // menos entradas que proxies: el header no lo armaron los proxies
            return request.getRemoteAddr();
        }
        String ip = entradas.get(indice);
        return ip.isEmpty() || ip.length() > LARGO_MAXIMO ? request.getRemoteAddr() : ip;
    }
}
