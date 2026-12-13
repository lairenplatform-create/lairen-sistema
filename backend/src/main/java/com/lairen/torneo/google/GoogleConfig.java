package com.lairen.torneo.google;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Slf4j
@Configuration
public class GoogleConfig {

    @Bean
    VerificadorGoogle verificadorGoogle(GoogleProperties props) {
        if (!props.configurado()) {
            log.warn("Sin GOOGLE_CLIENT_ID: no se puede entrar con Google");
        }
        return new VerificadorGoogle(props);
    }
}
