package com.lairen.torneo.mail;

import com.lairen.torneo.entity.DestinoPase;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.InvitacionTienda;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.PedidoTienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.service.InscripcionService;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.Locale;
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
        return armar(usuario, "Confirmá tu cuenta de Lairen La Historia",
                "Para terminar de crear tu cuenta (usuario %s), confirmá tu email con este link:"
                        .formatted(usuario.getUsername()),
                "Confirmar mi cuenta", link, "El link vence en 24 horas. Si no creaste esta cuenta, ignorá este mail.");
    }

    /** Va al email nuevo: el que puede abrir ese link es el que lo usa. */
    public Mail cambioDeEmail(Usuario usuario, String codigo) {
        String link = front + "/cuenta/confirmar?codigo=" + URLEncoder.encode(codigo, StandardCharsets.UTF_8);
        Mail mail = armar(usuario, "Confirmá tu email nuevo de Lairen La Historia",
                "Pediste usar este email en tu cuenta (usuario %s). Confirmalo con este link:".formatted(usuario.getUsername()),
                "Confirmar mi email", link,
                "El link vence en 24 horas. Hasta que lo confirmes, tu cuenta sigue con el email de antes. Si no lo pediste, ignorá este mail.");
        return new Mail(usuario.getEmailNuevo(), mail.asunto(), mail.html(), mail.texto());
    }

    /** Alguien quiso crear una cuenta con un email que ya tiene una. */
    public Mail yaTenesCuenta(Usuario usuario) {
        return armar(usuario, "Ya tenés una cuenta en Lairen La Historia",
                "Quisieron crear una cuenta con este email, pero ya tenés una (usuario %s). Entrá con ella o, si no te acordás la contraseña, elegí otra con este link:"
                        .formatted(usuario.getUsername()),
                "Elegir otra contraseña", front + "/cuenta/olvide", "Si no fuiste vos, ignorá este mail: tu cuenta sigue igual.");
    }

    /** Va al email de siempre: si no fue el dueño, cambiar la contraseña anula el pedido. */
    public Mail avisoCambioDeEmail(Usuario usuario) {
        return armar(usuario, "Pidieron cambiar el email de tu cuenta de Lairen La Historia",
                "Pidieron pasar tu cuenta (usuario %s) a %s. Si no fuiste vos, cambiá ya tu contraseña con este link: eso anula el pedido."
                        .formatted(usuario.getUsername(), usuario.getEmailNuevo()),
                "Cambiar mi contraseña", front + "/cuenta/olvide", "Si fuiste vos, no hagas nada con este mail.");
    }

    public Mail nuevaClave(Usuario usuario, String codigo) {
        String link = front + "/cuenta/nueva-clave?codigo=" + URLEncoder.encode(codigo, StandardCharsets.UTF_8);
        return armar(usuario, "Cambiá tu contraseña de Lairen La Historia",
                "Pediste cambiar la contraseña de tu cuenta (usuario %s). Elegí una nueva con este link:"
                        .formatted(usuario.getUsername()),
                "Elegir contraseña nueva", link,
                "El link vence en 1 hora y sirve una sola vez. Si no lo pediste, ignorá este mail: tu contraseña sigue igual.");
    }

    /** Una tienda lo sumó a un evento con su email: la cuenta la termina con este link. */
    public Mail sumadoAUnEvento(Usuario usuario, Evento evento, String codigo) {
        return armar(usuario, evento.getTienda().getNombre() + " te sumó a un evento",
                "%s te sumó a %s, el %s. Terminá tu cuenta para ver tu mesa, cargar tus resultados y guardar tu historial."
                        .formatted(evento.getTienda().getNombre(), evento.getNombre(), cuando(evento)),
                "Terminar mi cuenta", front + "/cuenta/terminar?codigo=" + URLEncoder.encode(codigo, StandardCharsets.UTF_8),
                "El link vence en 7 días. Si no fuiste vos, ignorá este mail.");
    }

    /** Se confirmaron los pases de un evento y uno es suyo. */
    public Mail paseConfirmado(Usuario usuario, Evento evento, DestinoPase destino, int temporada) {
        String pase = switch (destino) {
            case NACIONAL -> "tu pase al Nacional " + temporada;
            case CONCLAVE -> "tu pase al Cónclave de Campeones";
            case CLASIFICATORIO -> "la inscripción gratis al Clasificatorio que elijas";
        };
        return armar(usuario, "Confirmaron tu pase", "Por %s, en %s, ganaste %s."
                        .formatted(evento.getNombre(), evento.getTienda().getNombre(), pase),
                "Ver los clasificados", front + "/clasificados", "Si algo no está bien, hablá con la tienda.");
    }

    /** Subió de la lista de espera: ya tiene lugar en el evento. */
    public Mail lugarLiberado(Usuario usuario, Evento evento) {
        String link = front + "/eventos/" + evento.getId();
        return armar(usuario, "Se liberó un lugar: ya estás anotado",
                "Se liberó un lugar en %s, en %s (%s), y pasaste de la lista de espera a estar anotado."
                        .formatted(evento.getNombre(), evento.getTienda().getNombre(), cuando(evento)),
                "Ver el evento", link, "Si al final no podés ir, bajate desde la página del evento así el lugar pasa al siguiente.");
    }

    /** B27: la tienda o el admin le cambió el día o la hora a un evento en el que está anotado (o en espera). */
    public Mail cambioDeFecha(Usuario usuario, Evento evento) {
        return armar(usuario, "Cambió la fecha de " + evento.getNombre(),
                "%s, en %s, cambió de fecha. Ahora es el %s.".formatted(evento.getNombre(), evento.getTienda().getNombre(), cuando(evento)),
                "Ver el evento", front + "/eventos/" + evento.getId(),
                "Si no podés ir, avisale a la tienda o bajate desde la página del evento.");
    }

    /** Se canceló una fecha de una liga (la cerraron antes o se reabrió) en la que estaba anotado o en espera. */
    public Mail eventoCancelado(Usuario usuario, Evento evento) {
        return armar(usuario, "Se canceló " + evento.getNombre(),
                "%s, en %s, que era el %s, no se juega.".formatted(evento.getNombre(), evento.getTienda().getNombre(), cuando(evento)),
                "Ver otros eventos", front + "/eventos", "Si tenés dudas, hablá con la tienda.");
    }

    /** Al dueño: el admin armó un evento que maneja su tienda. */
    public Mail eventoAsignado(Usuario usuario, Evento evento) {
        return armar(usuario, "Tu tienda organiza " + evento.getNombre(),
                "%s organiza %s, el %s.".formatted(evento.getTienda().getNombre(), evento.getNombre(), cuando(evento)),
                "Ver el evento", front + "/admin/tienda/eventos/" + evento.getId(), "Lo armó el admin y lo maneja tu tienda.");
    }

    /** Entró al repechaje de una liga: ya está anotado. */
    public Mail repechaje(Usuario usuario, Evento evento) {
        return armar(usuario, "Jugás el " + evento.getNombre(),
                "Por tu puesto en la liga jugás el %s, en %s, el %s. Es eliminación directa y el que gana va al Nacional."
                        .formatted(evento.getNombre(), evento.getTienda().getNombre(), cuando(evento)),
                "Ver el evento", front + "/eventos/" + evento.getId(), "Ya estás anotado. Si no podés ir, avisale a la tienda.");
    }

    /** B27: el admin aprobó la liga de su tienda. */
    public Mail ligaAprobada(Usuario usuario, Liga liga) {
        return armar(usuario, "Aprobamos la liga " + liga.getNombre(),
                "La liga %s de %s está aprobada y ya se ve en público:".formatted(liga.getNombre(), liga.getTienda().getNombre()),
                "Ver la liga", front + "/ligas/" + liga.getId(), "Abrí la inscripción de cada fecha desde el panel de la tienda.");
    }

    /** B27: el admin rechazó la liga de su tienda: la corrigen y la vuelven a mandar. */
    public Mail ligaRechazada(Usuario usuario, Liga liga) {
        return armar(usuario, "Revisá la liga " + liga.getNombre(),
                "No pudimos aprobar todavía la liga %s de %s. El motivo: %s. Corregila y mandala de nuevo:"
                        .formatted(liga.getNombre(), liga.getTienda().getNombre(), liga.getMotivoRechazo()),
                "Corregir la liga", front + "/admin/tienda/ligas", "Hasta que se apruebe no se ve en público.");
    }

    /** Lo invitaron al equipo de una tienda. Con `codigo` todavía no terminó su cuenta: la termina y ve la invitación. */
    public Mail invitacionEquipo(InvitacionTienda invitacion, String codigo) {
        String tienda = invitacion.getTienda().getNombre();
        String puede = switch (invitacion.getRol()) {
            case DUENO -> "hacer todo en la tienda y manejar el equipo";
            case ORGANIZADOR -> "crear eventos y ligas y cargar resultados";
            case JUEZ -> "manejar el tiempo, corregir resultados y sancionar en los eventos de la tienda";
        };
        return armar(invitacion.getUsuario(), tienda + " te invita a su equipo",
                "%s te invita a su equipo con el rol de %s. Vas a poder %s.".formatted(tienda, invitacion.getRol().nombre(), puede),
                "Ver la invitación", codigo == null ? front + "/cuenta/invitacion/" + invitacion.getId() : front + "/cuenta/terminar?codigo=" + URLEncoder.encode(codigo, StandardCharsets.UTF_8),
                (codigo == null ? "" : "El link vence en 7 días. ") + "Si no conocés la tienda, ignorá este mail.");
    }

    /** Al que la mandó. */
    public Mail invitacionRechazada(Usuario usuario, InvitacionTienda invitacion) {
        String invitado = invitacion.getUsuario().getUsername();
        return armar(usuario, invitado + " rechazó la invitación",
                "%s no aceptó sumarse al equipo de %s.".formatted(invitado, invitacion.getTienda().getNombre()),
                "Ver el equipo", front + "/admin/tienda/equipo", "Si fue sin querer, le podés mandar otra.");
    }

    /** La tienda les recuerda a los anotados que falta su mazo. */
    public Mail faltaElMazo(Usuario usuario, Evento evento) {
        return armar(usuario, "Falta tu mazo para " + evento.getNombre(),
                "Estás anotado en %s, en %s, el %s, y todavía no mandaste el mazo.".formatted(evento.getNombre(), evento.getTienda().getNombre(), cuando(evento)),
                "Mandar el mazo", front + "/eventos/" + evento.getId() + "/mazo", "Si al final no podés ir, bajate desde la página del evento.");
    }

    /** B15: el admin lo asignó como juez de un evento: acepta o rechaza en Mi cuenta. */
    public Mail juezAsignado(com.lairen.torneo.entity.JuezEvento asignacion) {
        Evento evento = asignacion.getEvento();
        return armar(asignacion.getUsuario(), "Te asignaron como juez de " + evento.getNombre(),
                "El admin te asignó como juez de %s, en %s (%s). Aceptá o rechazá desde tu cuenta:"
                        .formatted(evento.getNombre(), evento.getTienda().getNombre(), cuando(evento)),
                "Ver la asignación", front + "/cuenta",
                "Si aceptás, vas a llevar ese evento en lugar de los jueces de la tienda.");
    }

    /** Al admin que lo asignó: ese juez no puede. */
    public Mail juezRechazo(Usuario admin, com.lairen.torneo.entity.JuezEvento asignacion) {
        Evento evento = asignacion.getEvento();
        String juez = asignacion.getUsuario().nombreParaMostrar();
        return armar(admin, juez + " no puede arbitrar " + evento.getNombre(),
                "%s no puede arbitrar %s, en %s (%s).".formatted(juez, evento.getNombre(), evento.getTienda().getNombre(), cuando(evento)),
                "Ver los eventos", front + "/admin/eventos", "Podés asignar a otro.");
    }

    /** A un admin: hay una tienda nueva (o corregida) para revisar. */
    public Mail pedidoTienda(Usuario admin, PedidoTienda pedido, boolean corregido) {
        Usuario quien = pedido.getUsuario();
        return armar(admin, (corregido ? "Corrigieron el pedido de " : "Tienda nueva para revisar: ") + pedido.getNombre(),
                "%s (usuario %s) %s la tienda %s, en %s. Revisala y aprobala o rechazala desde el panel:".formatted(
                        quien.nombreParaMostrar(), quien.getUsername(), corregido ? "corrigió el pedido de" : "pidió sumar",
                        pedido.getNombre(), pedido.getProvincia()),
                "Ver los pedidos", front + "/admin/pendientes",
                "Antes de aprobarla podés escribirle por WhatsApp para confirmar que la tienda es suya.");
    }

    /** Aprobaron su tienda: ya es su dueño y tiene el modo tienda. */
    public Mail tiendaAprobada(PedidoTienda pedido) {
        return armar(pedido.getUsuario(), "Aprobamos tu tienda " + pedido.getNombre(),
                "¡Listo! %s ya está en Lairen y sos su dueño. Entrá a tu cuenta y elegí el modo tienda para armar tu equipo:"
                        .formatted(pedido.getNombre()),
                "Ir a mi cuenta", front + "/cuenta",
                "Desde el panel de la tienda invitás a tu equipo: organizadores y jueces.");
    }

    /** Rechazaron su pedido: lo puede corregir y volver a mandar. */
    public Mail tiendaRechazada(PedidoTienda pedido) {
        return armar(pedido.getUsuario(), "Revisá el pedido de tu tienda " + pedido.getNombre(),
                "No pudimos aprobar todavía %s. El motivo: %s. Corregí el pedido y mandalo de nuevo:"
                        .formatted(pedido.getNombre(), pedido.getMotivo()),
                "Corregir el pedido", front + "/tiendas/registrar",
                "Si tenés dudas, respondé este mail.");
    }

    /** "sábado 19/12 a las 15:00", en hora de Argentina. */
    /** El admin sumó a su cuenta lo que había jugado sin ella. */
    public Mail historialSumado(Usuario usuario, Jugador jugador) {
        return armar(usuario, "Sumamos tu historial",
                "Lo que jugaste como %s ya cuenta en tu perfil y en las tablas.".formatted(jugador.getNombre()),
                "Ver mi perfil", front + "/cuenta", "Si algo no es tuyo, avisanos.");
    }

    public Mail historialRechazado(Usuario usuario, Jugador jugador, String motivo) {
        return armar(usuario, "No pudimos sumar tu historial",
                "No sumamos a tu cuenta lo que jugó %s. El motivo: %s. Podés corregirlo y pedirlo de nuevo:".formatted(jugador.getNombre(), motivo),
                "Sumar mi historial", front + "/cuenta/historial", "Tu cuenta sigue igual.");
    }

    private static String cuando(Evento evento) {
        return DateTimeFormatter.ofPattern("EEEE d/M 'a las' HH:mm", Locale.of("es", "AR"))
                .format(evento.getInicio().atZone(InscripcionService.ZONA));
    }

    /** Escapa lo que podría meter HTML (el nombre lo escribe el jugador); los acentos quedan como están. */
    private static String esc(String texto) {
        return HtmlUtils.htmlEscape(texto, "UTF-8");
    }

    private Mail armar(Usuario usuario, String asunto, String intro, String boton, String link, String pie) {
        String nombre = usuario.nombreParaMostrar();
        String texto = """
                Hola %s:

                %s
                %s

                %s

                Lairen La Historia
                """.formatted(nombre, intro, link, pie);
        String html = """
                <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#1f1f1f">
                  <h2 style="color:#8a6d1f">Lairen La Historia</h2>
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
