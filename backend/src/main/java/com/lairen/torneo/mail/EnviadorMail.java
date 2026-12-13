package com.lairen.torneo.mail;

/** Manda un mail. Si falla, tira una excepción (el que llama decide qué hacer). */
public interface EnviadorMail {

    void enviar(Mail mail);
}
