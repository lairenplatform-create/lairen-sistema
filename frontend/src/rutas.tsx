import { lazy, type ComponentType } from 'react'
import { type RouteObject } from 'react-router'
import { InicioPanel, RutaProtegida, SoloRol, SoloSiPuede } from './layout/LayoutAdmin'
import { LayoutPublico } from './layout/LayoutPublico'
import { Pantalla } from './layout/Pantalla'
import { ErrorDeRuta, NoEncontrada } from './paginas/Errores'

/** El código de cada pantalla baja recién cuando se entra. */
const pagina = <P,>(cargar: () => Promise<ComponentType<P>>) => lazy(async () => ({ default: await cargar() }))

const Login = pagina(() => import('./paginas/admin/Login').then((m) => m.Login))
const CompletarGoogle = pagina(() => import('./paginas/cuenta/CompletarGoogle').then((m) => m.CompletarGoogle))
const Confirmar = pagina(() => import('./paginas/cuenta/Confirmar').then((m) => m.Confirmar))
const Entrar = pagina(() => import('./paginas/cuenta/Entrar').then((m) => m.Entrar))
const Invitacion = pagina(() => import('./paginas/cuenta/Invitacion').then((m) => m.Invitacion))
const MiCuenta = pagina(() => import('./paginas/cuenta/MiCuenta').then((m) => m.MiCuenta))
const RegistrarTienda = pagina(() => import('./paginas/cuenta/RegistrarTienda').then((m) => m.RegistrarTienda))
const MiMesa = pagina(() => import('./paginas/cuenta/MiMesa').then((m) => m.MiMesa))
const NuevaClave = pagina(() => import('./paginas/cuenta/NuevaClave').then((m) => m.NuevaClave))
const OlvideClave = pagina(() => import('./paginas/cuenta/OlvideClave').then((m) => m.OlvideClave))
const TerminarCuenta = pagina(() => import('./paginas/cuenta/TerminarCuenta').then((m) => m.TerminarCuenta))
const Registro = pagina(() => import('./paginas/cuenta/Registro').then((m) => m.Registro))
const Entretienda = pagina(() => import('./paginas/Entretienda').then((m) => m.Entretienda))
const Inicio = pagina(() => import('./paginas/Inicio').then((m) => m.Inicio))
const DetalleEvento = pagina(() => import('./paginas/DetalleEvento').then((m) => m.DetalleEvento))
const EnviarMazo = pagina(() => import('./paginas/EnviarMazo').then((m) => m.EnviarMazo))
const Eventos = pagina(() => import('./paginas/Eventos').then((m) => m.Eventos))
const Perfil = pagina(() => import('./paginas/Perfil').then((m) => m.Perfil))
const Buscar = pagina(() => import('./paginas/Buscar').then((m) => m.Buscar))
const PaginaTienda = pagina(() => import('./paginas/PaginaTienda').then((m) => m.PaginaTienda))
const Clasificados = pagina(() => import('./paginas/Clasificados').then((m) => m.Clasificados))
const Privacidad = pagina(() => import('./paginas/Legales').then((m) => m.Privacidad))
const Terminos = pagina(() => import('./paginas/Legales').then((m) => m.Terminos))
const Liga = pagina(() => import('./paginas/Liga').then((m) => m.Liga))
const Ligas = pagina(() => import('./paginas/Ligas').then((m) => m.Ligas))
const Tiendas = pagina(() => import('./paginas/Tiendas').then((m) => m.Tiendas))
const AdminEventos = pagina(() => import('./paginas/admin/AdminEventos').then((m) => m.AdminEventos))
const AdminJugador = pagina(() => import('./paginas/admin/AdminJugadores').then((m) => m.AdminJugador))
const AdminJugadores = pagina(() => import('./paginas/admin/AdminJugadores').then((m) => m.AdminJugadores))
const AdminEntretienda = pagina(() => import('./paginas/admin/AdminEntretienda').then((m) => m.AdminEntretienda))
const EditarEntretienda = pagina(() => import('./paginas/admin/AdminEntretienda').then((m) => m.EditarEntretienda))
const AdminTienda = pagina(() => import('./paginas/admin/AdminTiendas').then((m) => m.AdminTienda))
const AdminTiendas = pagina(() => import('./paginas/admin/AdminTiendas').then((m) => m.AdminTiendas))
const AdminClasificados = pagina(() => import('./paginas/admin/AdminClasificados').then((m) => m.AdminClasificados))
const PedidoDeHistorial = pagina(() => import('./paginas/admin/Pendientes').then((m) => m.PedidoDeHistorial))
const PedidoDeLiga = pagina(() => import('./paginas/admin/Pendientes').then((m) => m.PedidoDeLiga))
const PedidoDeTienda = pagina(() => import('./paginas/admin/Pendientes').then((m) => m.PedidoDeTienda))
const Pendientes = pagina(() => import('./paginas/admin/Pendientes').then((m) => m.Pendientes))
const EventoDelAdmin = pagina(() => import('./paginas/admin/EventoDelAdmin').then((m) => m.EventoDelAdmin))
const TiendaResumen = pagina(() => import('./paginas/tienda/Resumen').then((m) => m.Resumen))
const EventosDeTienda = pagina(() => import('./paginas/tienda/Eventos').then((m) => m.Eventos))
const EventoDeTienda = pagina(() => import('./paginas/tienda/Evento').then((m) => m.Evento))
const EnCurso = pagina(() => import('./paginas/juez/MisEventos').then((m) => m.EnCurso))
const JugadorDelEvento = pagina(() => import('./paginas/juez/Jugador').then((m) => m.Jugador))
const EditarEvento = pagina(() => import('./paginas/tienda/EditarEvento').then((m) => m.EditarEvento))
const Sumar = pagina(() => import('./paginas/tienda/Sumar').then((m) => m.Sumar))
const TiendaEquipo = pagina(() => import('./paginas/tienda/Equipo').then((m) => m.Equipo))
const Invitar = pagina(() => import('./paginas/tienda/Invitar').then((m) => m.Invitar))
const TiendaPagina = pagina(() => import('./paginas/tienda/MiPagina').then((m) => m.MiPagina))
const LigasDeTienda = pagina(() => import('./paginas/tienda/Ligas').then((m) => m.Ligas))
const LigaDeTienda = pagina(() => import('./paginas/tienda/Liga').then((m) => m.Liga))
const EditarLiga = pagina(() => import('./paginas/tienda/EditarLiga').then((m) => m.EditarLiga))
const TiendaEstadisticas = pagina(() => import('./paginas/admin/TiendaEstadisticas').then((m) => m.TiendaEstadisticas))

/**
 * Mapa de pantallas → rutas:
 *   1 Inicio                       /                    5 Perfil        /jugadores/:id
 *     Eventos (listado y detalle)   /eventos, /eventos/:id
 *     Ligas y tiendas (listados)   /ligas, /ligas/:id, /tiendas
 *     Entretienda (general)        /entretienda, /entretienda/:id
 *     Legales                      /terminos, /privacidad
 *   4 Buscador                     /buscar?q=
 *     Cuenta de jugador            /entrar, /registro, /registro/google, /cuenta, /cuenta/datos, /cuenta/clave, /cuenta/privacidad, /cuenta/tiendas, /cuenta/historial, /cuenta/vitrina, /cuenta/confirmar, /cuenta/olvide, /cuenta/nueva-clave, /cuenta/terminar
 */
export const rutas: RouteObject[] = [
  // sin menú: solo "Volver al inicio"
  {
    element: <Pantalla />,
    errorElement: <ErrorDeRuta />,
    children: [
      { path: 'entrar', element: <Entrar /> },
      { path: 'registro', element: <Registro /> },
      { path: 'cuenta/terminar', element: <TerminarCuenta /> },
      { path: 'cuenta/invitacion/:invitacionId', element: <Invitacion /> },
      { path: 'admin/login', element: <Login /> },
    ],
  },
  {
    element: <LayoutPublico />,
    errorElement: <ErrorDeRuta />,
    children: [
      { index: true, element: <Inicio /> },
      { path: 'tiendas', element: <Tiendas /> },
      { path: 'tiendas/registrar', element: <RegistrarTienda /> },
      { path: 'tiendas/:tiendaId', element: <PaginaTienda /> },
      { path: 'eventos', element: <Eventos /> },
      { path: 'eventos/:eventoId', element: <DetalleEvento /> },
      { path: 'eventos/:eventoId/mazo', element: <EnviarMazo /> },
      { path: 'ligas', element: <Ligas /> },
      { path: 'ligas/:ligaId', element: <Liga /> },
      { path: 'clasificados', element: <Clasificados /> },
      { path: 'entretienda', element: <Entretienda /> },
      { path: 'entretienda/:entretiendaId', element: <Entretienda /> },
      { path: 'terminos', element: <Terminos /> },
      { path: 'privacidad', element: <Privacidad /> },
      { path: 'buscar', element: <Buscar /> },
      { path: 'jugadores/:jugadorId', element: <Perfil /> },
      { path: 'registro/google', element: <CompletarGoogle /> },
      { path: 'cuenta', element: <MiCuenta /> },
      { path: 'cuenta/datos', element: <MiCuenta hoja="datos" /> },
      { path: 'cuenta/clave', element: <MiCuenta hoja="clave" /> },
      { path: 'cuenta/privacidad', element: <MiCuenta hoja="privacidad" /> },
      { path: 'cuenta/tiendas', element: <MiCuenta hoja="tiendas" /> },
      { path: 'cuenta/historial', element: <MiCuenta hoja="historial" /> },
      { path: 'cuenta/vitrina', element: <MiCuenta hoja="vitrina" /> },
      { path: 'mesa', element: <MiMesa /> },
      { path: 'cuenta/confirmar', element: <Confirmar /> },
      { path: 'cuenta/olvide', element: <OlvideClave /> },
      { path: 'cuenta/nueva-clave', element: <NuevaClave /> },
      { path: '*', element: <NoEncontrada /> },
    ],
  },
  {
    path: 'admin',
    element: <RutaProtegida />,
    errorElement: <ErrorDeRuta />,
    children: [
      { index: true, element: <InicioPanel /> },
      {
        element: <SoloRol roles={['ADMIN']} />,
        children: [
          { path: 'eventos', element: <AdminEventos /> },
          { path: 'eventos/nuevo', element: <EventoDelAdmin /> },
          { path: 'eventos/:eventoId/editar', element: <EventoDelAdmin /> },
          // los especiales los lleva también el admin (B6)
          { path: 'eventos/:eventoId', element: <EventoDeTienda /> },
          { path: 'eventos/:eventoId/sumar', element: <Sumar /> },
          { path: 'eventos/:eventoId/jugadores/:inscripcionId', element: <JugadorDelEvento /> },
          { path: 'entretienda', element: <AdminEntretienda /> },
          { path: 'entretienda/nuevo', element: <EditarEntretienda /> },
          { path: 'entretienda/:entretiendaId', element: <EditarEntretienda /> },
          { path: 'jugadores', element: <AdminJugadores /> },
          { path: 'tiendas', element: <AdminTiendas /> },
          { path: 'jugadores/:jugadorId', element: <AdminJugador /> },
          { path: 'tiendas/:tiendaId', element: <AdminTienda /> },
          { path: 'pendientes', element: <Pendientes /> },
          { path: 'pendientes/tiendas/:id', element: <PedidoDeTienda /> },
          { path: 'pendientes/ligas/:id', element: <PedidoDeLiga /> },
          { path: 'pendientes/historiales/:id', element: <PedidoDeHistorial /> },
          { path: 'clasificados', element: <AdminClasificados /> },
        ],
      },
      {
        path: 'tienda',
        element: <SoloRol roles={['TIENDA', 'JUEZ']} />,
        children: [
          { index: true, element: <InicioPanel /> },
          { path: 'resumen', element: <SoloSiPuede tarea="EVENTOS"><TiendaResumen /></SoloSiPuede> },
          { path: 'eventos', element: <EventosDeTienda /> },
          { path: 'eventos/nuevo', element: <SoloSiPuede tarea="EVENTOS"><EditarEvento /></SoloSiPuede> },
          { path: 'eventos/:eventoId', element: <EventoDeTienda /> },
          { path: 'eventos/:eventoId/editar', element: <SoloSiPuede tarea="EVENTOS"><EditarEvento /></SoloSiPuede> },
          { path: 'eventos/:eventoId/sumar', element: <Sumar /> },
          { path: 'eventos/:eventoId/jugadores/:inscripcionId', element: <JugadorDelEvento /> },
          { path: 'en-curso', element: <EnCurso /> },
          { path: 'estadisticas', element: <TiendaEstadisticas /> },
          { path: 'ligas', element: <SoloSiPuede tarea="EVENTOS"><LigasDeTienda /></SoloSiPuede> },
          { path: 'ligas/nueva', element: <SoloSiPuede tarea="EVENTOS"><EditarLiga /></SoloSiPuede> },
          { path: 'ligas/:ligaId', element: <SoloSiPuede tarea="EVENTOS"><LigaDeTienda /></SoloSiPuede> },
          { path: 'ligas/:ligaId/editar', element: <SoloSiPuede tarea="EVENTOS"><EditarLiga /></SoloSiPuede> },
          { path: 'equipo', element: <TiendaEquipo /> },
          { path: 'equipo/sumar', element: <SoloSiPuede tarea="EQUIPO"><Invitar /></SoloSiPuede> },
          { path: 'pagina', element: <SoloSiPuede tarea="PAGINA"><TiendaPagina /></SoloSiPuede> },
        ],
      },
    ],
  },
]
