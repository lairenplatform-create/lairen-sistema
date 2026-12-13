package com.lairen.torneo.mail;

/** Un mail para mandar: en HTML y en texto plano (para los clientes que no muestran HTML). */
public record Mail(String para, String asunto, String html, String texto) {
}
