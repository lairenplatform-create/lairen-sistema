import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { Cargando } from '../ui/Estados'

/** El lugar de la pantalla: muestra que carga mientras baja su código. */
export const Pantalla = () => <Suspense fallback={<Cargando />}><Outlet /></Suspense>
