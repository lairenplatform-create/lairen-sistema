package com.lairen.torneo.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.jayway.jsonpath.JsonPath;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** El pedido que se le hace a la API de Resend, contra un servidor HTTP local. */
class EnviadorResendTest {

    HttpServer servidor;
    final AtomicReference<String> cuerpo = new AtomicReference<>();
    final AtomicReference<String> autorizacion = new AtomicReference<>();
    final AtomicReference<String> ruta = new AtomicReference<>();
    final AtomicInteger pedidos = new AtomicInteger();
    volatile int respuesta = 200;
    /** Cuántos pedidos rechaza con 429 antes de responder normal. */
    volatile int demasiados = 0;

    @BeforeEach
    void levantar() throws Exception {
        servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        servidor.createContext("/", ex -> {
            ruta.set(ex.getRequestMethod() + " " + ex.getRequestURI().getPath());
            autorizacion.set(ex.getRequestHeaders().getFirst("Authorization"));
            cuerpo.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] r = "{\"id\":\"abc\"}".getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            boolean frenar = pedidos.incrementAndGet() <= demasiados;
            if (frenar) {
                ex.getResponseHeaders().add("Retry-After", "1");
            }
            ex.sendResponseHeaders(frenar ? 429 : respuesta, r.length);
            ex.getResponseBody().write(r);
            ex.close();
        });
        servidor.start();
    }

    @AfterEach
    void bajar() {
        servidor.stop(0);
    }

    EnviadorResend enviador() {
        return new EnviadorResend(new MailProperties("Torneo <torneo@ejemplo.com>", "re_clave_de_prueba",
                "http://127.0.0.1:" + servidor.getAddress().getPort(), Duration.ofSeconds(5)));
    }

    @Test
    void mandaElMailConLaClaveYElRemitente() {
        enviador().enviar(new Mail("juan@mail.com", "Asunto", "<p>Hola</p>", "Hola"));

        assertThat(ruta.get()).isEqualTo("POST /emails");
        assertThat(autorizacion.get()).isEqualTo("Bearer re_clave_de_prueba");
        String json = cuerpo.get();
        assertThat((String) JsonPath.read(json, "$.from")).isEqualTo("Torneo <torneo@ejemplo.com>");
        assertThat((List<String>) JsonPath.read(json, "$.to")).containsExactly("juan@mail.com");
        assertThat((String) JsonPath.read(json, "$.subject")).isEqualTo("Asunto");
        assertThat((String) JsonPath.read(json, "$.html")).isEqualTo("<p>Hola</p>");
        assertThat((String) JsonPath.read(json, "$.text")).isEqualTo("Hola");
    }

    @Test
    void siResendPideEsperarReintentaYElMailSale() {
        demasiados = 1;
        enviador().enviar(new Mail("juan@mail.com", "Asunto", "<p>Hola</p>", "Hola"));
        assertThat(pedidos.get()).isEqualTo(2);
    }

    @Test
    void siResendRechazaElMailTiraUnaExcepcion() {
        respuesta = 403;
        assertThatThrownBy(() -> enviador().enviar(new Mail("juan@mail.com", "A", "<p>h</p>", "h")))
                .isInstanceOf(RuntimeException.class);
    }
}
