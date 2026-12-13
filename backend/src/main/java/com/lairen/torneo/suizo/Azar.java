package com.lairen.torneo.suizo;

import java.security.SecureRandom;
import java.util.Random;
import org.springframework.stereotype.Component;

/** De dónde sale el azar de la ronda 1 (los tests lo reemplazan por uno con semilla). */
@Component
public class Azar {

    public Random nuevo() {
        return new SecureRandom();
    }
}
