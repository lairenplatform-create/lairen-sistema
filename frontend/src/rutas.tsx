import { type RouteObject } from 'react-router'
import { InicioPanel, RutaProtegida, SoloRol, SoloSiPuede } from './layout/LayoutAdmin'
import { LayoutPublico } from './layout/LayoutPublico'
import {
  AdminEventos, AdminJugadores, AdminEntretienda, EditarEntretienda, AdminClasificados, AdminJugador, AdminTienda, AdminTiendas, PedidoDeHistorial, PedidoDeLiga, PedidoDeTienda, Pendientes, TiendaEquipo, Invitar, TiendaEstadisticas, TiendaPagina, LigasDeTienda, LigaDeTienda, EditarLiga,
  EditarEvento, EnCurso, JugadorDelEvento, EventosDeTienda, EventoDeTienda, EventoDelAdmin, Sumar, TiendaResumen,
} from './paginas/admin/secciones'
import { Login } from './paginas/admin/Login'
import { CompletarGoogle } from './paginas/cuenta/CompletarGoogle'
import { Confirmar } from './paginas/cuenta/Confirmar'
import { Entrar } from './paginas/cuenta/Entrar'
import { Invitacion } from './paginas/cuenta/Invitacion'
import { MiCuenta } from './paginas/cuenta/MiCuenta'
import { RegistrarTienda } from './paginas/cuenta/RegistrarTienda'
import { MiMesa } from './paginas/cuenta/MiMesa'
import { NuevaClave } from './paginas/cuenta/NuevaClave'
import { OlvideClave } from './paginas/cuenta/OlvideClave'
import { TerminarCuenta } from './paginas/cuenta/TerminarCuenta'
import { Registro } from './paginas/cuenta/Registro'
import { ErrorDeRuta, NoEncontrada } from './paginas/Errores'
import { Entretienda } from './paginas/Entretienda'
import { Inicio } from './paginas/Inicio'
import { DetalleEvento } from './paginas/DetalleEvento'
import { EnviarMazo } from './paginas/EnviarMazo'
import { Eventos } from './paginas/Eventos'
import { Perfil } from './paginas/Perfil'
import { Buscar } from './paginas/Buscar'
import { PaginaTienda } from './paginas/PaginaTienda'
import { Clasificados } from './paginas/Clasificados'
import { Privacidad, Terminos } from './paginas/Legales'
import { Liga } from './paginas/Liga'
import { Ligas } from './paginas/Ligas'
import { Tiendas } from './paginas/Tiendas'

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
  { path: 'entrar', element: <Entrar />, errorElement: <ErrorDeRuta /> },
  { path: 'registro', element: <Registro />, errorElement: <ErrorDeRuta /> },
  { path: 'cuenta/terminar', element: <TerminarCuenta />, errorElement: <ErrorDeRuta /> },
  { path: 'cuenta/invitacion/:invitacionId', element: <Invitacion />, errorElement: <ErrorDeRuta /> },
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
  { path: 'admin/login', element: <Login />, errorElement: <ErrorDeRuta /> },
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
