package com.lairen.torneo.mail;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Mails (prefijo "mail" en application.yml).
 *
 * @param remitente    quién manda los mails, por ejemplo "Torneo Entretienda &lt;torneo@dominio&gt;".
 *                     Sin un dominio verificado en Resend, solo sirve onboarding@resend.dev (y los
 *                     mails solo le llegan al dueño de la cuenta de Resend)
 * @param resendApiKey clave de la API de Resend; vacía = los mails se escriben en el log (desarrollo)
 * @param resendUrl    la API de Resend
 * @param timeout      cuánto se espera a Resend
 */
@ConfigurationProperties(prefix = "mail")
public record MailProperties(String remitente, String resendApiKey, String resendUrl, Duration timeout) {

    public boolean conResend() {
        return resendApiKey != null && !resendApiKey.isBlank();
    }
}
