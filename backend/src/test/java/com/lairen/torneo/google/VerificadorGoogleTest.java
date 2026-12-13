package com.lairen.torneo.google;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** Qué tokens de Google se aceptan: solo los firmados por Google, emitidos por Google, para nuestra app y vigentes. */
class VerificadorGoogleTest {

    final GoogleDePrueba google = new GoogleDePrueba();
    final VerificadorGoogle verificador = google.verificador();
    static final Map<String, Object> DATOS = Map.of("sub", "123", "email", "Ana@Gmail.com", "email_verified", true, "name", "Ana Gómez");

    @Test
    void aceptaUnTokenDeGoogleParaEstaApp() {
        DatosGoogle datos = verificador.verificar(google.token("123", "Ana@Gmail.com", true, "Ana Gómez"));
        assertThat(datos).isEqualTo(new DatosGoogle("123", "ana@gmail.com", true, "Ana Gómez"));
        // el emisor sin https también es de Google
        assertThat(verificador.verificar(google.token(DATOS, "accounts.google.com", GoogleDePrueba.CLIENT_ID, Duration.ofHours(1))).sub())
                .isEqualTo("123");
    }

    @Test
    void rechazaUnTokenParaOtraApp() {
        assertThatThrownBy(() -> verificador.verificar(google.token(DATOS, "https://accounts.google.com", "otra-app", Duration.ofHours(1))))
                .isInstanceOf(TokenGoogleInvalidoException.class);
    }

    @Test
    void rechazaUnTokenDeOtroEmisor() {
        assertThatThrownBy(() -> verificador.verificar(google.token(DATOS, "https://evil.example.com", GoogleDePrueba.CLIENT_ID, Duration.ofHours(1))))
                .isInstanceOf(TokenGoogleInvalidoException.class);
    }

    @Test
    void rechazaUnTokenVencido() {
        assertThatThrownBy(() -> verificador.verificar(google.token(DATOS, "https://accounts.google.com", GoogleDePrueba.CLIENT_ID, Duration.ofMinutes(-10))))
                .isInstanceOf(TokenGoogleInvalidoException.class);
    }

    @Test
    void rechazaUnTokenFirmadoConOtraClave() {
        String deOtro = new GoogleDePrueba().token("123", "ana@gmail.com", true, "Ana");
        assertThatThrownBy(() -> verificador.verificar(deOtro)).isInstanceOf(TokenGoogleInvalidoException.class);
        assertThatThrownBy(() -> verificador.verificar("cualquier-cosa")).isInstanceOf(TokenGoogleInvalidoException.class);
    }
}
