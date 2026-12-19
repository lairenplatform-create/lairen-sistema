package com.lairen.torneo.mail;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

/** Manda los mails con la API HTTP de Resend (POST /emails). */
public class EnviadorResend implements EnviadorMail {

    private static final int INTENTOS = 5;

    private final RestClient cliente;
    private final String remitente;

    public EnviadorResend(MailProperties props) {
        HttpClient http = HttpClient.newBuilder().connectTimeout(props.timeout()).build();
        JdkClientHttpRequestFactory fabrica = new JdkClientHttpRequestFactory(http);
        fabrica.setReadTimeout(props.timeout());
        this.cliente = RestClient.builder()
                .baseUrl(props.resendUrl())
                .requestFactory(fabrica)
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + props.resendApiKey())
                .build();
        this.remitente = props.remitente();
    }

    /** Resend acepta 10 pedidos por segundo: avisar a todos los anotados se pasa, así que con un 429 espera y reintenta. */
    @Override
    public void enviar(Mail mail) {
        for (int intento = 1; ; intento++) {
            try {
                pedir(mail);
                return;
            } catch (HttpClientErrorException.TooManyRequests e) {
                if (intento == INTENTOS) {
                    throw e;
                }
                esperar(e.getResponseHeaders());
            }
        }
    }

    /** Lo que pide retry-after, entre 1 y 5 segundos. */
    private static void esperar(HttpHeaders respuesta) {
        String pide = respuesta == null ? null : respuesta.getFirst(HttpHeaders.RETRY_AFTER);
        long segundos = pide != null && pide.matches("\\d{1,9}") ? Math.clamp(Long.parseLong(pide), 1, 5) : 1;
        try {
            Thread.sleep(Duration.ofSeconds(segundos));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Se cortó la espera para mandar el mail", e);
        }
    }

    private void pedir(Mail mail) {
        cliente.post().uri("/emails")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                        "from", remitente,
                        "to", List.of(mail.para()),
                        "subject", mail.asunto(),
                        "html", mail.html(),
                        "text", mail.texto()))
                .retrieve()
                .toBodilessEntity();
    }
}
