package com.lairen.torneo.service;

/** El usuario está logueado pero no puede hacer eso (por ejemplo, tocar un evento de otra tienda): 403. */
public class SinPermisoException extends RuntimeException {

    public SinPermisoException(String mensaje) {
        super(mensaje);
    }
}
