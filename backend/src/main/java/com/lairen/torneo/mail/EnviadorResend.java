package com.lairen.torneo.mail;

import java.net.http.HttpClient;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/** Manda los mails con la API HTTP de Resend (POST /emails). */
public class EnviadorResend implements EnviadorMail {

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

    @Override
    public void enviar(Mail mail) {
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
