package com.lairen.torneo.mail;

import lombok.extern.slf4j.Slf4j;

/**
 * Sin clave de Resend (desarrollo): en vez de mandar el mail, lo escribe en el log, con los links,
 * para poder probar la confirmación y el cambio de contraseña.
 */
@Slf4j
public class EnviadorEnLog implements EnviadorMail {

    @Override
    public void enviar(Mail mail) {
        log.info("Mail (no se mandó: falta RESEND_API_KEY) para {} - {}\n{}", mail.para(), mail.asunto(), mail.texto());
    }
}
