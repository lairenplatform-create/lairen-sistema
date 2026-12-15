package com.lairen.torneo.mail;

import com.lairen.torneo.entity.InvitacionTienda;
import com.lairen.torneo.entity.Usuario;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

/** El texto de los mails de la cuenta del jugador. Los links van al front (el primero de FRONT_URL). */
@Component
public class CorreosCuenta {

    private final String front;

    public CorreosCuenta(@Value("${torneo.front-url}") String frontUrl) {
        this.front = Arrays.stream(frontUrl.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .findFirst()
                .orElse("http://localhost:5173")
                .replaceAll("/+$", "");
    }

    public Mail confirmacion(Usuario usuario, String codigo) {
        String link = front + "/cuenta/confirmar?codigo=" + URLEncoder.encode(codigo, StandardCharsets.UTF_8);
        return armar(usuario, "Confirmá tu cuenta del Torneo Entretienda",
                "Para terminar de crear tu cuenta (usuario %s), confirmá tu email con este link:"
                        .formatted(usuario.getUsername()),
                "Confirmar mi cuenta", link, "El link vence en 24 horas. Si no creaste esta cuenta, ignorá este mail.");
    }

    public Mail nuevaClave(Usuario usuario, String codigo) {
        String link = front + "/cuenta/nueva-clave?codigo=" + URLEncoder.encode(codigo, StandardCharsets.UTF_8);
        return armar(usuario, "Cambiá tu contraseña del Torneo Entretienda",
                "Pediste cambiar la contraseña de tu cuenta (usuario %s). Elegí una nueva con este link:"
                        .formatted(usuario.getUsername()),
                "Elegir contraseña nueva", link,
                "El link vence en 1 hora y sirve una sola vez. Si no lo pediste, ignorá este mail: tu contraseña sigue igual.");
    }

    /** Subió de la lista de espera: ya tiene lugar en la fecha. */
    public Mail lugarLiberado(Usuario usuario, com.lairen.torneo.entity.Fecha fecha) {
        String link = front + "/fechas/" + fecha.getId();
        String cuando = java.time.format.DateTimeFormatter.ofPattern("EEEE d/M 'a las' HH:mm", java.util.Locale.of("es", "AR"))
                .format(fecha.getInicio().atZone(com.lairen.torneo.service.InscripcionService.ZONA));
        return armar(usuario, "Se liberó un lugar: ya estás anotado",
                "Se liberó un lugar en la fecha de %s (%s) y pasaste de la lista de espera a estar anotado."
                        .formatted(fecha.getTienda().getNombre(), cuando),
                "Ver la fecha", link, "Si al final no podés ir, bajate desde la página de la fecha así el lugar pasa al siguiente.");
    }

    /** Lo invitaron al equipo de una tienda: la acepta o la rechaza en Mi cuenta. */
    public Mail invitacionEquipo(InvitacionTienda invitacion) {
        Usuario por = invitacion.getInvitadoPor();
        String quien = por == null ? "Te invitaron" : por.nombreParaMostrar() + " te invitó";
        return armar(invitacion.getUsuario(), "Te invitaron al equipo de " + invitacion.getTienda().getNombre(),
                "%s a sumarte al equipo de %s como %s. Aceptá o rechazá la invitación desde tu cuenta:"
                        .formatted(quien, invitacion.getTienda().getNombre(), invitacion.getRol().nombre()),
                "Ver la invitación", front + "/cuenta",
                "Si no conocés a esta tienda, rechazala: nadie entra a tu cuenta sin que la aceptes.");
    }

    /** Escapa lo que podría meter HTML (el nombre lo escribe el jugador); los acentos quedan como están. */
    private static String esc(String texto) {
        return HtmlUtils.htmlEscape(texto, "UTF-8");
    }

    private Mail armar(Usuario usuario, String asunto, String intro, String boton, String link, String pie) {
        String nombre = usuario.getNombre();
        String texto = """
                Hola %s:

                %s
                %s

                %s

                Torneo Entretienda Lairen
                """.formatted(nombre, intro, link, pie);
        String html = """
                <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#1f1f1f">
                  <h2 style="color:#8a6d1f">Torneo Entretienda Lairen</h2>
                  <p>Hola %s:</p>
                  <p>%s</p>
                  <p style="margin:28px 0"><a href="%s" style="background:#c9a646;color:#111;padding:12px 20px;text-decoration:none;font-weight:bold">%s</a></p>
                  <p style="font-size:13px;color:#555">Si el botón no anda, copiá este link en el navegador:<br>%s</p>
                  <p style="font-size:13px;color:#555">%s</p>
                </div>
                """.formatted(esc(nombre), esc(intro), esc(link),
                boton, esc(link), esc(pie));
        return new Mail(usuario.getEmail(), asunto, html, texto);
    }
}
