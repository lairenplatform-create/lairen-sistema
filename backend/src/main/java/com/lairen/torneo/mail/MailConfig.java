package com.lairen.torneo.mail;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** Elige cómo se mandan los mails: con Resend si hay clave, si no al log. Se mandan aparte (@Async). */
@Slf4j
@Configuration
@EnableAsync
public class MailConfig {

    @Bean
    @ConditionalOnMissingBean
    EnviadorMail enviadorMail(MailProperties props) {
        if (props.conResend()) {
            log.info("Mails con Resend, desde {}", props.remitente());
            return new EnviadorResend(props);
        }
        log.warn("Sin RESEND_API_KEY: los mails NO se mandan, se escriben en el log (solo para desarrollo)");
        return new EnviadorEnLog();
    }
}
