package com.lairen.torneo.service;

/** Se pidió algo que no existe (una tienda, un evento, un jugador). La API lo devuelve como 404. */
public class NoEncontradoException extends RuntimeException {

    public NoEncontradoException(String mensaje) {
        super(mensaje);
    }
}
