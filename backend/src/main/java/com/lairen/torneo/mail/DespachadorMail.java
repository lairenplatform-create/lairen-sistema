package com.lairen.torneo.mail;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Manda los mails recién cuando se guardó lo que los pidió (si la transacción falla, no sale ningún
 * mail con un link que no sirve) y en otro hilo: el pedido no espera a Resend, y el tiempo de
 * respuesta no delata si un email tiene cuenta. Si Resend falla, queda en el log; el jugador puede
 * pedir que se le reenvíe.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DespachadorMail {

    private final EnviadorMail enviador;

    @Async
    @TransactionalEventListener(fallbackExecution = true)
    public void mandar(MailPendiente pendiente) {
        Mail mail = pendiente.mail();
        try {
            enviador.enviar(mail);
        } catch (RuntimeException e) {
            log.error("No se pudo mandar el mail '{}' a {}: {}", mail.asunto(), mail.para(), e.getMessage());
        }
    }
}
