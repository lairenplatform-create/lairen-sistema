import { Navigate, type RouteObject } from 'react-router'
import { InicioPanel, RutaProtegida, SoloDelTorneo, SoloRol, SoloSiPuede } from './layout/LayoutAdmin'
import { LayoutPublico } from './layout/LayoutPublico'
import {
  AdminFechas, AdminJugadores, AdminSemanas, AdminTiendas, AdminUsuarios, TiendaEquipo, TiendaEstadisticas, TiendaFechas, TiendaPagina, TiendaSemanas,
  ListaFecha, TiendaRondas,
} from './paginas/admin/secciones'
import { Login } from './paginas/admin/Login'
import { CompletarGoogle } from './paginas/cuenta/CompletarGoogle'
import { Confirmar } from './paginas/cuenta/Confirmar'
import { Entrar } from './paginas/cuenta/Entrar'
import { MiCuenta } from './paginas/cuenta/MiCuenta'
import { RegistrarTienda } from './paginas/cuenta/RegistrarTienda'
import { MiMesa } from './paginas/cuenta/MiMesa'
import { NuevaClave } from './paginas/cuenta/NuevaClave'
import { OlvideClave } from './paginas/cuenta/OlvideClave'
import { Registro } from './paginas/cuenta/Registro'
import { ErrorDeRuta, NoEncontrada } from './paginas/Errores'
import { Inicio } from './paginas/Inicio'
import { EnVivo } from './paginas/EnVivo'
import { DetalleFecha } from './paginas/DetalleFecha'
import { Fechas } from './paginas/Fechas'
import { Perfil } from './paginas/Perfil'
import { Buscar } from './paginas/Buscar'
import { CaraACara } from './paginas/CaraACara'
import { PaginaTienda } from './paginas/PaginaTienda'

/**
 * Mapa de pantallas → rutas:
 *   1 Inicio (general + pestañas)  /                    5 Perfil        /jugadores/:id
 *   2 Tabla de tienda              /tiendas/:tiendaId   6 Cara a cara   /jugadores/:id/vs/:rivalId
 *   3 En vivo                      /en-vivo             7 Panel admin   /admin/*
 *     Fechas (listado y detalle)   /fechas, /fechas/:id
 *   4 Buscador                     /buscar?q=
 *     Cuenta de jugador            /entrar, /registro, /registro/google, /cuenta, /cuenta/confirmar, /cuenta/olvide, /cuenta/nueva-clave
 */
export const rutas: RouteObject[] = [
  {
    element: <LayoutPublico />,
    errorElement: <ErrorDeRuta />,
    children: [
      { index: true, element: <Inicio /> },
      { path: 'tiendas/registrar', element: <RegistrarTienda /> },
      { path: 'tiendas/:tiendaId', element: <PaginaTienda /> },
      { path: 'en-vivo', element: <EnVivo /> },
      { path: 'fechas', element: <Fechas /> },
      { path: 'fechas/:fechaId', element: <DetalleFecha /> },
      { path: 'buscar', element: <Buscar /> },
      { path: 'jugadores/:jugadorId', element: <Perfil /> },
      { path: 'jugadores/:jugadorId/vs/:rivalId', element: <CaraACara /> },
      { path: 'entrar', element: <Entrar /> },
      { path: 'registro', element: <Registro /> },
      { path: 'registro/google', element: <CompletarGoogle /> },
      { path: 'cuenta', element: <MiCuenta /> },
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
          { path: 'fechas', element: <AdminFechas /> },
          { path: 'semanas', element: <AdminSemanas /> },
          { path: 'jugadores', element: <AdminJugadores /> },
          { path: 'usuarios', element: <AdminUsuarios /> },
          { path: 'tiendas', element: <AdminTiendas /> },
        ],
      },
      {
        path: 'tienda',
        element: <SoloRol roles={['TIENDA', 'JUEZ']} />,
        children: [
          { index: true, element: <Navigate to="fechas" replace /> },
          {
            element: <SoloDelTorneo />,
            children: [
              { path: 'fechas', element: <TiendaFechas /> },
              { path: 'fechas/:fechaId', element: <ListaFecha /> },
              { path: 'fechas/:fechaId/rondas', element: <TiendaRondas /> },
              { path: 'semanas', element: <SoloSiPuede tarea="FECHAS"><TiendaSemanas /></SoloSiPuede> },
              { path: 'estadisticas', element: <TiendaEstadisticas /> },
            ],
          },
          { path: 'equipo', element: <TiendaEquipo /> },
          { path: 'pagina', element: <SoloSiPuede tarea="PAGINA"><TiendaPagina /></SoloSiPuede> },
        ],
      },
    ],
  },
]
