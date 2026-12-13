package com.lairen.torneo.mail;

import java.time.Duration;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/**
 * En vez de mandar los mails, los guarda para que el test los lea (con @Import). Los mails salen en
 * otro hilo, así que se esperan un rato.
 */
public class BuzonDePrueba implements EnviadorMail {

    private static final Pattern CODIGO = Pattern.compile("codigo=([A-Za-z0-9_-]+)");

    private final BlockingQueue<Mail> recibidos = new LinkedBlockingQueue<>();

    @Override
    public void enviar(Mail mail) {
        recibidos.add(mail);
    }

    /** El próximo mail que llegue (falla si no llega ninguno en 5 segundos). */
    public Mail esperar() {
        Mail mail = recibir(Duration.ofSeconds(5));
        if (mail == null) {
            throw new AssertionError("No llegó ningún mail");
        }
        return mail;
    }

    /** Null si no llega ninguno en ese tiempo. */
    public Mail recibir(Duration espera) {
        try {
            return recibidos.poll(espera.toMillis(), TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    public void vaciar() {
        recibidos.clear();
    }

    /** El código del link del mail. */
    public static String codigoDe(Mail mail) {
        Matcher m = CODIGO.matcher(mail.texto());
        if (!m.find()) {
            throw new AssertionError("El mail no tiene link con código: " + mail.texto());
        }
        return m.group(1);
    }

    @TestConfiguration(proxyBeanMethods = false)
    public static class Config {

        @Bean
        @Primary
        BuzonDePrueba buzonDePrueba() {
            return new BuzonDePrueba();
        }
    }
}
